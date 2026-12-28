import type { Unsubscribe } from 'firebase/firestore';
import {
  type AccountRecord,
  type AccountSession,
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  type AdminPermissions,
  ALL_STARTER_METRICS,
  type BoardMember,
  type BoardMetric,
  type CarryForwardAlert,
  type CarryForwardDayMode,
  type CarryForwardEntry,
  type CarryForwardEntrySource,
  type CarryForwardEntryStatus,
  type CarryForwardHoliday,
  type CarryForwardMember,
  type CarryForwardReportedStatus,
  type CarryForwardScheduleMode,
  type CarryForwardSettings,
  DEFAULT_BOARD_ID,
  isRetiredMetric,
  MEMBER_COLOR_PALETTE,
  type PasswordResetRequest,
  type ScoreBoard,
  type ScoreEntry,
  type ScoringPolicy,
  type TempHalfDayRange,
  VALIDATION_LIMITS,
  type WorkspaceProfile,
} from '../types';
import {
  DEFAULT_CARRY_FORWARD_CONFIG,
  findMatchingAccountIdForColumn,
  findMissingTeamMembersForCarryForward,
  findOrphanedCarryForwardColumns,
  normalizeNameKey,
  toLocalDateKey,
} from '../utils/carryForward';
import {
  createDemoTimestamp,
  DEFAULT_DEMO_SEED,
  DEMO_ADMIN_ACCOUNT_ID,
  DEMO_ADMIN_EMAIL,
  DEMO_RECRUITER_ACCOUNT_ID,
  DEMO_RECRUITER_EMAIL,
  DEMO_VIEWER_ACCOUNT_ID,
  DEMO_VIEWER_EMAIL,
  type DemoDataset,
  generateDemoDataset,
} from './demoSeed';

export type DemoRole = 'admin' | 'recruiter' | 'viewer';

export interface DemoAccountInfo {
  role: DemoRole;
  label: string;
  description: string;
  session: AccountSession;
}

const DEMO_STORAGE_KEY = 'pointledger_demo_v1';
const DEMO_SESSION_STORAGE_KEY = 'pointledger_account_session_v1';

let memoryDataset: DemoDataset | null = null;
const memoryStorage = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();

function hasLocalStorage(): boolean {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function readStorage(key: string): string | null {
  if (hasLocalStorage()) {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return memoryStorage.get(key) ?? null;
    }
  }
  return memoryStorage.get(key) ?? null;
}

function writeStorage(key: string, value: string | null): void {
  if (hasLocalStorage()) {
    try {
      if (value === null) {
        globalThis.localStorage.removeItem(key);
      } else {
        globalThis.localStorage.setItem(key, value);
      }
      return;
    } catch {
      // fall through to memoryStorage
    }
  }
  if (value === null) {
    memoryStorage.delete(key);
  } else {
    memoryStorage.set(key, value);
  }
}

function isSerializedTimestamp(val: unknown): val is { seconds: number; nanoseconds: number } {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.seconds === 'number' &&
    typeof obj.nanoseconds === 'number' &&
    (obj.type === 'firestore/timestamp/1.0' || Object.keys(obj).length === 2)
  );
}

function reviveTimestamps<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => reviveTimestamps(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    if (isSerializedTimestamp(value)) {
      const ms = value.seconds * 1000 + Math.round(value.nanoseconds / 1_000_000);
      return createDemoTimestamp(ms) as unknown as T;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = reviveTimestamps(v);
    }
    return out as T;
  }
  return value;
}

function loadDataset(): DemoDataset {
  if (memoryDataset) return memoryDataset;
  const raw = readStorage(DEMO_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = reviveTimestamps(JSON.parse(raw) as DemoDataset);
      if (parsed && parsed.boards && parsed.entries && parsed.members) {
        memoryDataset = parsed;
        return memoryDataset;
      }
    } catch {
      // Corrupted snapshot — regenerate clean dataset
    }
  }
  memoryDataset = generateDemoDataset(DEFAULT_DEMO_SEED);
  persistDataset();
  return memoryDataset;
}

function persistDataset(): void {
  if (!memoryDataset) return;
  try {
    writeStorage(DEMO_STORAGE_KEY, JSON.stringify(memoryDataset));
  } catch {
    // Ignore quota errors in constrained environments
  }
}

function notifyChannel(channel: string): void {
  const subs = listeners.get(channel);
  if (!subs) return;
  for (const fn of Array.from(subs)) {
    try {
      fn();
    } catch (err) {
      console.error('Demo store listener error:', err);
    }
  }
}

function notifyChannels(...channels: string[]): void {
  persistDataset();
  for (const ch of channels) {
    notifyChannel(ch);
  }
}

function subscribeChannel(channel: string, emit: () => void): Unsubscribe {
  let set = listeners.get(channel);
  if (!set) {
    set = new Set();
    listeners.set(channel, set);
  }
  set.add(emit);
  emit();
  return () => {
    set?.delete(emit);
    if (set && set.size === 0) {
      listeners.delete(channel);
    }
  };
}

function sanitizeDemoId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, VALIDATION_LIMITS.MAX_ID_LEN);
  return cleaned || 'board-1';
}

function generateDemoId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return sanitizeDemoId(`${prefix}-${ts}-${rand}`);
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(max, Math.max(min, val));
}

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return MEMBER_COLOR_PALETTE[Math.abs(hash) % MEMBER_COLOR_PALETTE.length];
}

function ensureBoardBuckets(ds: DemoDataset, boardId: string): void {
  ds.metrics[boardId] ??= {};
  ds.members[boardId] ??= {};
  ds.entries[boardId] ??= {};
  ds.carryForwardMembers[boardId] ??= {};
  ds.carryForwardEntries[boardId] ??= {};
  ds.carryForwardHolidays[boardId] ??= {};
  ds.carryForwardAlerts[boardId] ??= {};
}

function isValidDateKey(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function buildEntryId(dateKey: string, columnId: string): string {
  return sanitizeDemoId(`${dateKey}__${sanitizeDemoId(columnId)}`);
}

function sanitizeTempRanges(ranges: TempHalfDayRange[]): TempHalfDayRange[] {
  const cleaned: TempHalfDayRange[] = [];
  for (const r of ranges) {
    const startDate = r.startDate.trim();
    const endDate = r.endDate.trim();
    if (!isValidDateKey(startDate) || !isValidDateKey(endDate)) continue;
    const [a, b] = startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
    cleaned.push({
      startDate: a,
      endDate: b,
      note: clampString(r.note || '', VALIDATION_LIMITS.MAX_CF_RANGE_NOTE_LEN),
    });
    if (cleaned.length >= VALIDATION_LIMITS.MAX_CF_TEMP_RANGES) break;
  }
  return cleaned;
}

const STARTER_METRICS_LIST = ALL_STARTER_METRICS.map((item) => ({
  id: item.id,
  name: item.name,
  defaultPoints: item.points,
  multiplier: 1,
  description: item.description,
}));

// ---------------------------------------------------------------------------
// Public Demo Controls
// ---------------------------------------------------------------------------

export function getDemoAccounts(): DemoAccountInfo[] {
  return [
    {
      role: 'admin',
      label: 'Demo Admin',
      description: 'Full access to scoring, rules, team management, insights, and sheet controls.',
      session: {
        accountId: DEMO_ADMIN_ACCOUNT_ID,
        name: 'RK HR Admin',
        email: DEMO_ADMIN_EMAIL,
        department: 'Leadership',
        hasPassword: true,
      },
    },
    {
      role: 'recruiter',
      label: 'Demo Recruiter',
      description: 'Log scores, update own carry-forward sheet cells, and track trophies.',
      session: {
        accountId: DEMO_RECRUITER_ACCOUNT_ID,
        name: 'Priya Nair',
        email: DEMO_RECRUITER_EMAIL,
        department: 'Tech Hiring',
        hasPassword: true,
      },
    },
    {
      role: 'viewer',
      label: 'Demo Viewer',
      description: 'Read-only preview perspective across leaderboard, badges, and activity.',
      session: {
        accountId: DEMO_VIEWER_ACCOUNT_ID,
        name: 'Guest Viewer',
        email: DEMO_VIEWER_EMAIL,
        department: 'Guest',
        hasPassword: true,
      },
    },
  ];
}

export function switchDemoRole(role: DemoRole): AccountSession {
  const account = getDemoAccounts().find((a) => a.role === role) ?? getDemoAccounts()[0];
  writeStorage(DEMO_SESSION_STORAGE_KEY, JSON.stringify(account.session));
  notifyChannel('session');
  return account.session;
}

export function resetDemoData(seed: number = DEFAULT_DEMO_SEED): DemoDataset {
  memoryDataset = generateDemoDataset(seed);
  persistDataset();
  for (const ch of Array.from(listeners.keys())) {
    notifyChannel(ch);
  }
  return memoryDataset;
}

// ---------------------------------------------------------------------------
// Auth & Accounts
// ---------------------------------------------------------------------------

export async function lookupAccountAuthState(
  rawEmail: string,
  hashEmailFn: (email: string) => Promise<string>
) {
  const cleanEmail = clampString(rawEmail.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const emailHash = await hashEmailFn(cleanEmail);
  const isAdminEmail = cleanEmail === ADMIN_EMAIL.toLowerCase();
  const ds = loadDataset();
  const accountId = isAdminEmail
    ? ADMIN_ACCOUNT_ID
    : sanitizeDemoId(`acct-${emailHash.slice(0, 32)}`);
  const existing =
    ds.accounts[accountId] ||
    (cleanEmail === DEMO_RECRUITER_EMAIL ? ds.accounts[DEMO_RECRUITER_ACCOUNT_ID] : undefined);

  return {
    email: cleanEmail,
    accountId: existing?.accountId || accountId,
    emailHash,
    isAdminEmail,
    exists: Boolean(existing),
    name: existing?.name || (isAdminEmail ? 'RK HR Admin' : ''),
    department: existing?.department || (isAdminEmail ? 'Leadership' : ''),
    hasPassword: Boolean(existing?.hasPassword),
    passwordResetUnlocked: Boolean(existing?.passwordResetUnlocked),
  };
}

export async function authenticateOrCreateAccount(
  params: {
    name: string;
    email: string;
    department: string;
    password: string;
    mode: 'signin' | 'signup' | 'reset_unlocked' | 'admin_signin' | 'admin_setup';
    currentBoardId: string;
  },
  hashEmailFn: (email: string) => Promise<string>
): Promise<AccountSession> {
  const cleanEmail = clampString(params.email.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const ds = loadDataset();
  const isAdminEmail = cleanEmail === ADMIN_EMAIL.toLowerCase();
  const emailHash = await hashEmailFn(cleanEmail);
  const defaultId = isAdminEmail ? ADMIN_ACCOUNT_ID : sanitizeDemoId(`acct-${emailHash.slice(0, 32)}`);
  const matchedByDemoEmail =
    cleanEmail === DEMO_RECRUITER_EMAIL ? ds.accounts[DEMO_RECRUITER_ACCOUNT_ID] : undefined;
  const accountId = matchedByDemoEmail?.accountId || defaultId;
  const existing = ds.accounts[accountId];
  const nowTs = createDemoTimestamp(Date.now());
  const cleanName =
    clampString(params.name || existing?.name || (isAdminEmail ? 'RK HR Admin' : ''), VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) ||
    'Demo User';
  const cleanDept = clampString(
    params.department || existing?.department || (isAdminEmail ? 'Leadership' : 'Recruiting'),
    VALIDATION_LIMITS.MAX_DEPARTMENT_LEN
  );

  const joined = existing?.joinedBoardIds ? [...existing.joinedBoardIds] : [];
  if (!joined.includes(params.currentBoardId)) {
    joined.unshift(params.currentBoardId);
  }

  ds.accounts[accountId] = {
    accountId,
    name: cleanName,
    emailHash,
    department: cleanDept,
    joinedBoardIds: joined.slice(0, 20),
    hasPassword: true,
    passwordResetUnlocked: false,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };

  ds.workspaceProfiles[accountId] = {
    accountId,
    name: cleanName,
    department: cleanDept,
    hasPassword: true,
    ...(isAdminEmail || ds.workspaceProfiles[accountId]?.isAdmin ? { isAdmin: true } : {}),
    isShared: true,
    createdAt: ds.workspaceProfiles[accountId]?.createdAt || nowTs,
    updatedAt: nowTs,
  };

  ensureBoardBuckets(ds, params.currentBoardId);
  const memberId = sanitizeDemoId(`member-${accountId}`);
  const existingMember = ds.members[params.currentBoardId][memberId];
  ds.members[params.currentBoardId][memberId] = {
    id: memberId,
    boardId: params.currentBoardId,
    name: cleanName,
    role: cleanDept || existingMember?.role || 'Teammate',
    avatarColor: existingMember?.avatarColor || pickColor(cleanName),
    addedByAccountId: accountId,
    linkedAccountId: accountId,
    ...(isAdminEmail || existingMember?.isAdmin ? { isAdmin: true } : {}),
    isShared: true,
    createdAt: existingMember?.createdAt || nowTs,
    updatedAt: nowTs,
  };

  notifyChannels('workspaceProfiles', `members:${params.currentBoardId}`);

  const session: AccountSession = {
    accountId,
    name: cleanName,
    email: cleanEmail,
    department: cleanDept,
    hasPassword: true,
  };
  writeStorage(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export async function setAccountPassword(session: AccountSession): Promise<AccountSession> {
  const ds = loadDataset();
  const nowTs = createDemoTimestamp(Date.now());
  if (ds.accounts[session.accountId]) {
    ds.accounts[session.accountId] = {
      ...ds.accounts[session.accountId],
      hasPassword: true,
      passwordResetUnlocked: false,
      passwordUpdatedAt: nowTs,
      updatedAt: nowTs,
    };
  }
  const updated: AccountSession = { ...session, hasPassword: true };
  writeStorage(DEMO_SESSION_STORAGE_KEY, JSON.stringify(updated));
  persistDataset();
  return updated;
}

export async function submitPasswordResetRequest(
  params: { email: string; name?: string; note?: string },
  hashEmailFn: (email: string) => Promise<string>
): Promise<{ alreadyPending: boolean }> {
  const cleanEmail = clampString(params.email.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Admin password is managed through server settings.');
  }
  const ds = loadDataset();
  const emailHash = await hashEmailFn(cleanEmail);
  const candidateId =
    cleanEmail === DEMO_RECRUITER_EMAIL
      ? DEMO_RECRUITER_ACCOUNT_ID
      : sanitizeDemoId(`acct-${emailHash.slice(0, 32)}`);
  const account = ds.accounts[candidateId];
  if (!account) {
    throw new Error('No account found for that email address.');
  }
  const requestId = sanitizeDemoId(`reset-${account.accountId}`);
  const existing = ds.passwordResetRequests[requestId];
  if (existing?.status === 'pending') {
    return { alreadyPending: true };
  }
  const nowTs = createDemoTimestamp(Date.now());
  ds.passwordResetRequests[requestId] = {
    requestId,
    accountId: account.accountId,
    requesterName:
      clampString(params.name || account.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || account.name,
    note: clampString(params.note || '', VALIDATION_LIMITS.MAX_RESET_NOTE_LEN),
    status: 'pending',
    resolvedByAccountId: '',
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels('passwordResetRequests');
  return { alreadyPending: false };
}

export function subscribeToPasswordResetRequests(
  onData: (requests: PasswordResetRequest[]) => void
): Unsubscribe {
  return subscribeChannel('passwordResetRequests', () => {
    const ds = loadDataset();
    const list = Object.values(ds.passwordResetRequests).filter(
      (r) => r.isShared && ['pending', 'approved', 'dismissed'].includes(r.status)
    );
    list.sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0);
    });
    onData(list);
  });
}

export async function approvePasswordResetRequest(params: {
  requestId: string;
  accountId: string;
  adminAccountId: string;
}): Promise<void> {
  const ds = loadDataset();
  const nowTs = createDemoTimestamp(Date.now());
  if (ds.passwordResetRequests[params.requestId]) {
    ds.passwordResetRequests[params.requestId] = {
      ...ds.passwordResetRequests[params.requestId],
      status: 'approved',
      resolvedByAccountId: params.adminAccountId,
      updatedAt: nowTs,
    };
  }
  if (ds.accounts[params.accountId]) {
    ds.accounts[params.accountId] = {
      ...ds.accounts[params.accountId],
      passwordResetUnlocked: true,
      updatedAt: nowTs,
    };
  }
  notifyChannels('passwordResetRequests');
}

export async function dismissPasswordResetRequest(params: {
  requestId: string;
  adminAccountId: string;
}): Promise<void> {
  const ds = loadDataset();
  const nowTs = createDemoTimestamp(Date.now());
  if (ds.passwordResetRequests[params.requestId]) {
    ds.passwordResetRequests[params.requestId] = {
      ...ds.passwordResetRequests[params.requestId],
      status: 'dismissed',
      resolvedByAccountId: params.adminAccountId,
      updatedAt: nowTs,
    };
  }
  notifyChannels('passwordResetRequests');
}

export async function upsertWorkspaceProfile(params: {
  accountId: string;
  name: string;
  department: string;
  hasPassword?: boolean;
}): Promise<void> {
  const ds = loadDataset();
  const cleanId = sanitizeDemoId(params.accountId);
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const cleanDept = clampString(params.department, VALIDATION_LIMITS.MAX_DEPARTMENT_LEN);
  if (!cleanId || !cleanName) return;
  const nowTs = createDemoTimestamp(Date.now());
  const existing = ds.workspaceProfiles[cleanId];
  ds.workspaceProfiles[cleanId] = {
    accountId: cleanId,
    name: cleanName,
    department: cleanDept,
    ...(typeof params.hasPassword === 'boolean'
      ? { hasPassword: params.hasPassword }
      : existing?.hasPassword !== undefined
      ? { hasPassword: existing.hasPassword }
      : {}),
    ...(existing?.isAdmin ? { isAdmin: true } : {}),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels('workspaceProfiles');
}

export function subscribeToWorkspaceProfiles(
  onData: (profiles: WorkspaceProfile[]) => void
): Unsubscribe {
  return subscribeChannel('workspaceProfiles', () => {
    const ds = loadDataset();
    const list = Object.values(ds.workspaceProfiles).filter((p) => p.isShared);
    list.sort((a, b) => a.name.localeCompare(b.name));
    onData(list);
  });
}

export async function verifySessionExists(accountId: string): Promise<AccountRecord | null> {
  const ds = loadDataset();
  if (ds.accounts[accountId]) return ds.accounts[accountId];
  if (accountId === DEMO_VIEWER_ACCOUNT_ID) {
    const nowTs = createDemoTimestamp(Date.now());
    return {
      accountId: DEMO_VIEWER_ACCOUNT_ID,
      name: 'Guest Viewer',
      emailHash: 'demo-viewer',
      department: 'Guest',
      joinedBoardIds: [DEFAULT_BOARD_ID],
      hasPassword: true,
      createdAt: nowTs,
      updatedAt: nowTs,
    };
  }
  return null;
}

export async function updateAccountProfile(params: {
  session: AccountSession;
  name: string;
  department: string;
  currentBoardId: string;
}): Promise<AccountSession> {
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const cleanDept = clampString(params.department, VALIDATION_LIMITS.MAX_DEPARTMENT_LEN);
  if (!cleanName) throw new Error('Name is required.');

  const ds = loadDataset();
  const nowTs = createDemoTimestamp(Date.now());
  if (ds.accounts[params.session.accountId]) {
    ds.accounts[params.session.accountId] = {
      ...ds.accounts[params.session.accountId],
      name: cleanName,
      department: cleanDept,
      updatedAt: nowTs,
    };
  }
  const memberId = sanitizeDemoId(`member-${params.session.accountId}`);
  if (ds.members[params.currentBoardId]?.[memberId]) {
    ds.members[params.currentBoardId][memberId] = {
      ...ds.members[params.currentBoardId][memberId],
      name: cleanName,
      role: cleanDept || 'Teammate',
      updatedAt: nowTs,
    };
  }
  await upsertWorkspaceProfile({
    accountId: params.session.accountId,
    name: cleanName,
    department: cleanDept,
    hasPassword: params.session.hasPassword,
  });
  notifyChannels(`members:${params.currentBoardId}`, 'workspaceProfiles');

  const updated: AccountSession = { ...params.session, name: cleanName, department: cleanDept };
  writeStorage(DEMO_SESSION_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export async function deleteAccountAndAllData(params: {
  accountId: string;
  currentBoardId: string;
}): Promise<void> {
  const ds = loadDataset();
  const account = ds.accounts[params.accountId];
  const boardIds = Array.from(
    new Set([params.currentBoardId, ...(account?.joinedBoardIds || []), ...Object.keys(ds.boards)])
  );
  const channels: string[] = ['workspaceProfiles'];
  for (const bId of boardIds) {
    if (!ds.members[bId]) continue;
    const memberIds = new Set(
      Object.values(ds.members[bId])
        .filter(
          (m) =>
            m.linkedAccountId === params.accountId || m.id === sanitizeDemoId(`member-${params.accountId}`)
        )
        .map((m) => m.id)
    );
    for (const mId of memberIds) {
      delete ds.members[bId][mId];
    }
    if (ds.entries[bId]) {
      for (const [eId, entry] of Object.entries(ds.entries[bId])) {
        if (memberIds.has(entry.memberId) || entry.submittedByAccountId === params.accountId) {
          delete ds.entries[bId][eId];
        }
      }
    }
    await deleteCarryForwardColumnsForAccount({ boardId: bId, accountId: params.accountId });
    channels.push(`members:${bId}`, `entries:${bId}`);
  }
  delete ds.workspaceProfiles[params.accountId];
  delete ds.accounts[params.accountId];
  writeStorage(DEMO_SESSION_STORAGE_KEY, null);
  notifyChannels(...channels);
}

// ---------------------------------------------------------------------------
// Boards, Metrics, Members & Entries
// ---------------------------------------------------------------------------

export async function ensureBoardInitialized(
  rawBoardId: string,
  actorAccountId: string,
  actorName: string
): Promise<string> {
  const boardId = sanitizeDemoId(rawBoardId);
  const ds = loadDataset();
  if (!ds.boards[boardId]) {
    const nowTs = createDemoTimestamp(Date.now());
    ds.boards[boardId] = {
      id: boardId,
      name: boardId === DEFAULT_BOARD_ID ? 'RK HR Team Scoreboard' : `Board ${boardId}`,
      description:
        'Building high-performing teams together — transparent monthly milestones, daily updates, and shared ownership.',
      scoringNotes:
        'Stages: Interview (10), Offer (15), Joined (30). Source Bonus: Naukri (30), Shine (50), LinkedIn (70). Google Review (5). Multiply by candidate count.',
      scoringPolicy: 'cumulative',
      dailyTarget: VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
      ownerId: sanitizeDemoId(actorAccountId || DEMO_ADMIN_ACCOUNT_ID),
      ownerName: clampString(actorName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'RK HR Management',
      isShared: true,
      status: 'active',
      createdAt: nowTs,
      updatedAt: nowTs,
    };
    ensureBoardBuckets(ds, boardId);
    for (const m of STARTER_METRICS_LIST) {
      ds.metrics[boardId][m.id] = {
        id: m.id,
        boardId,
        name: m.name,
        defaultPoints: m.defaultPoints,
        multiplier: m.multiplier,
        description: m.description,
        isShared: true,
        createdByAccountId: sanitizeDemoId(actorAccountId || DEMO_ADMIN_ACCOUNT_ID),
        createdAt: nowTs,
        updatedAt: nowTs,
      };
    }
    notifyChannels('boards', `board:${boardId}`, `metrics:${boardId}`);
  }
  return boardId;
}

export async function createNewBoard(params: {
  name: string;
  description: string;
  accountId: string;
  userName: string;
  userDepartment: string;
}): Promise<string> {
  const ds = loadDataset();
  const boardId = generateDemoId('board');
  const nowTs = createDemoTimestamp(Date.now());
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_BOARD_NAME_LEN) || 'New Team Board';
  const cleanDesc = clampString(params.description, VALIDATION_LIMITS.MAX_BOARD_DESC_LEN);
  const cleanOwner = clampString(params.userName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Team Member';

  ds.boards[boardId] = {
    id: boardId,
    name: cleanName,
    description: cleanDesc || 'Shared team point leaderboard.',
    scoringNotes:
      'Stages: Interview (10), Offer (15), Joined (30). Source Bonus: Naukri (30), Shine (50), LinkedIn (70). Google Review (5). Multiply by candidate count.',
    scoringPolicy: 'cumulative',
    dailyTarget: VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
    ownerId: params.accountId,
    ownerName: cleanOwner,
    isShared: true,
    status: 'active',
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  ensureBoardBuckets(ds, boardId);
  for (const m of STARTER_METRICS_LIST) {
    ds.metrics[boardId][m.id] = {
      id: m.id,
      boardId,
      name: m.name,
      defaultPoints: m.defaultPoints,
      multiplier: m.multiplier,
      description: m.description,
      isShared: true,
      createdByAccountId: params.accountId,
      createdAt: nowTs,
      updatedAt: nowTs,
    };
  }
  const memberId = sanitizeDemoId(`member-${params.accountId}`);
  ds.members[boardId][memberId] = {
    id: memberId,
    boardId,
    name: cleanOwner,
    role: clampString(params.userDepartment || 'Board Owner', VALIDATION_LIMITS.MAX_ROLE_LEN),
    avatarColor: pickColor(cleanOwner),
    addedByAccountId: params.accountId,
    linkedAccountId: params.accountId,
    isShared: true,
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  if (ds.accounts[params.accountId]) {
    const joined = ds.accounts[params.accountId].joinedBoardIds || [];
    if (!joined.includes(boardId)) {
      ds.accounts[params.accountId] = {
        ...ds.accounts[params.accountId],
        joinedBoardIds: [boardId, ...joined].slice(0, 20),
        updatedAt: nowTs,
      };
    }
  }

  notifyChannels('boards', `board:${boardId}`, `metrics:${boardId}`, `members:${boardId}`);
  return boardId;
}

export function subscribeToBoard(
  boardId: string,
  onData: (board: ScoreBoard | null) => void
): Unsubscribe {
  return subscribeChannel(`board:${boardId}`, () => {
    const ds = loadDataset();
    onData(ds.boards[boardId] ?? null);
  });
}

export function subscribeToSharedBoards(
  onData: (boards: ScoreBoard[]) => void
): Unsubscribe {
  return subscribeChannel('boards', () => {
    const ds = loadDataset();
    const list = Object.values(ds.boards).filter((b) => b.isShared);
    list.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
    onData(list);
  });
}

export function subscribeToMetrics(
  boardId: string,
  onData: (metrics: BoardMetric[]) => void
): Unsubscribe {
  return subscribeChannel(`metrics:${boardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.metrics[boardId] || {}).filter(
      (m) => m.isShared && !isRetiredMetric(m)
    );
    list.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
    onData(list);
  });
}

export function subscribeToMembers(
  boardId: string,
  onData: (members: BoardMember[]) => void
): Unsubscribe {
  return subscribeChannel(`members:${boardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.members[boardId] || {}).filter((m) => m.isShared);
    list.sort((a, b) => a.name.localeCompare(b.name));
    onData(list);
  });
}

export function subscribeToEntries(
  boardId: string,
  onData: (entries: ScoreEntry[]) => void
): Unsubscribe {
  return subscribeChannel(`entries:${boardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.entries[boardId] || {}).filter((e) => e.isShared);
    list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    onData(list);
  });
}

export async function addBoardMember(params: {
  boardId: string;
  name: string;
  role: string;
  addedByAccountId: string;
  linkedAccountId?: string;
  email?: string;
  avatarColor?: string;
}): Promise<BoardMember> {
  const ds = loadDataset();
  ensureBoardBuckets(ds, params.boardId);
  let resolvedLinkedAccountId = params.linkedAccountId || '';
  let resolvedName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  let resolvedRole = clampString(params.role, VALIDATION_LIMITS.MAX_ROLE_LEN);
  if (!resolvedName) throw new Error('Member name is required.');

  const memberId = resolvedLinkedAccountId
    ? sanitizeDemoId(`member-${resolvedLinkedAccountId}`)
    : generateDemoId('member');
  const nowTs = createDemoTimestamp(Date.now());
  const existing = ds.members[params.boardId][memberId];
  const member: BoardMember = {
    id: memberId,
    boardId: params.boardId,
    name: resolvedName,
    role: resolvedRole || existing?.role || 'Teammate',
    avatarColor: params.avatarColor || existing?.avatarColor || pickColor(resolvedName),
    addedByAccountId: existing?.addedByAccountId || params.addedByAccountId,
    linkedAccountId: resolvedLinkedAccountId,
    ...(existing?.isAdmin ? { isAdmin: true } : {}),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  ds.members[params.boardId][memberId] = member;
  notifyChannels(`members:${params.boardId}`);
  return member;
}

export async function deleteBoardMember(boardId: string, memberId: string): Promise<void> {
  const ds = loadDataset();
  const member = ds.members[boardId]?.[memberId];
  const linkedAccountId =
    member?.linkedAccountId ||
    (memberId.startsWith('member-acct-') ? memberId.slice('member-'.length) : '');
  if (ds.members[boardId]) {
    delete ds.members[boardId][memberId];
  }
  if (ds.entries[boardId]) {
    for (const [eId, entry] of Object.entries(ds.entries[boardId])) {
      if (entry.memberId === memberId) {
        delete ds.entries[boardId][eId];
      }
    }
  }
  if (linkedAccountId) {
    await deleteCarryForwardColumnsForAccount({ boardId, accountId: linkedAccountId });
  }
  notifyChannels(`members:${boardId}`, `entries:${boardId}`);
}

export async function setMemberAdminStatus(params: {
  boardId: string;
  memberId: string;
  isAdmin: boolean;
  linkedAccountId?: string;
  adminPermissions?: AdminPermissions;
}): Promise<void> {
  const ds = loadDataset();
  const nowTs = createDemoTimestamp(Date.now());
  const cleanPerms = params.adminPermissions ? { ...params.adminPermissions } : undefined;
  const applyUpdate = <T extends { isAdmin?: boolean; adminPermissions?: AdminPermissions; updatedAt: typeof nowTs }>(
    record: T
  ): T => {
    const next: T = {
      ...record,
      isAdmin: params.isAdmin,
      updatedAt: nowTs,
    };
    if (!params.isAdmin) {
      delete next.adminPermissions;
    } else if (cleanPerms) {
      next.adminPermissions = cleanPerms;
    }
    return next;
  };
  if (ds.members[params.boardId]?.[params.memberId]) {
    ds.members[params.boardId][params.memberId] = applyUpdate(
      ds.members[params.boardId][params.memberId]
    );
  }
  const accountId =
    params.linkedAccountId ||
    (params.memberId.startsWith('member-acct-') ? params.memberId.slice('member-'.length) : '');
  if (accountId && ds.workspaceProfiles[accountId]) {
    ds.workspaceProfiles[accountId] = applyUpdate(ds.workspaceProfiles[accountId]);
  }
  notifyChannels(`members:${params.boardId}`, 'workspaceProfiles');
}

export async function setWorkspaceProfileAdminStatus(params: {
  boardId: string;
  accountId: string;
  isAdmin: boolean;
  adminPermissions?: AdminPermissions;
}): Promise<void> {
  const ds = loadDataset();
  const cleanId = sanitizeDemoId(params.accountId);
  const nowTs = createDemoTimestamp(Date.now());
  const cleanPerms = params.adminPermissions ? { ...params.adminPermissions } : undefined;
  const applyUpdate = <T extends { isAdmin?: boolean; adminPermissions?: AdminPermissions; updatedAt: typeof nowTs }>(
    record: T
  ): T => {
    const next: T = {
      ...record,
      isAdmin: params.isAdmin,
      updatedAt: nowTs,
    };
    if (!params.isAdmin) {
      delete next.adminPermissions;
    } else if (cleanPerms) {
      next.adminPermissions = cleanPerms;
    }
    return next;
  };
  if (ds.workspaceProfiles[cleanId]) {
    ds.workspaceProfiles[cleanId] = applyUpdate(ds.workspaceProfiles[cleanId]);
  }
  const memberId = sanitizeDemoId(`member-${cleanId}`);
  if (ds.members[params.boardId]?.[memberId]) {
    ds.members[params.boardId][memberId] = applyUpdate(ds.members[params.boardId][memberId]);
  }
  notifyChannels('workspaceProfiles', `members:${params.boardId}`);
}

export async function removeWorkspaceAccount(params: {
  accountId: string;
  currentBoardId: string;
}): Promise<void> {
  const ds = loadDataset();
  const cleanId = sanitizeDemoId(params.accountId);
  if (!cleanId) return;
  const account = ds.accounts[cleanId];
  const boardIds = Array.from(
    new Set([params.currentBoardId, ...(account?.joinedBoardIds || []), ...Object.keys(ds.boards)])
  );
  const channels: string[] = ['workspaceProfiles'];
  for (const bId of boardIds) {
    const memberId = sanitizeDemoId(`member-${cleanId}`);
    if (ds.members[bId]?.[memberId]) {
      await deleteBoardMember(bId, memberId);
      channels.push(`members:${bId}`, `entries:${bId}`);
    }
    await deleteCarryForwardColumnsForAccount({ boardId: bId, accountId: cleanId });
  }
  delete ds.workspaceProfiles[cleanId];
  delete ds.accounts[cleanId];
  notifyChannels(...channels);
}

export async function logScoreEntry(params: {
  boardId: string;
  memberId: string;
  memberName: string;
  metricId: string;
  metricName: string;
  basePoints: number;
  multiplier: number;
  note: string;
  submittedByAccountId: string;
  submittedByName: string;
}): Promise<void> {
  const ds = loadDataset();
  ensureBoardBuckets(ds, params.boardId);
  const entryId = generateDemoId('score');
  const basePoints = clampNumber(
    params.basePoints,
    VALIDATION_LIMITS.MIN_BASE_POINTS,
    VALIDATION_LIMITS.MAX_BASE_POINTS
  );
  const multiplier = clampNumber(
    params.multiplier,
    VALIDATION_LIMITS.MIN_MULTIPLIER,
    VALIDATION_LIMITS.MAX_MULTIPLIER
  );
  const totalPoints = clampNumber(
    Math.round(basePoints * multiplier * 100) / 100,
    VALIDATION_LIMITS.MIN_TOTAL_POINTS,
    VALIDATION_LIMITS.MAX_TOTAL_POINTS
  );
  const nowTs = createDemoTimestamp(Date.now());
  ds.entries[params.boardId][entryId] = {
    id: entryId,
    boardId: params.boardId,
    memberId: params.memberId,
    memberName: clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Member',
    metricId: sanitizeDemoId(params.metricId),
    metricName: clampString(params.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
    basePoints,
    multiplier,
    totalPoints,
    note: clampString(params.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
    submittedByAccountId: params.submittedByAccountId,
    submittedByName:
      clampString(params.submittedByName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Teammate',
    lastEditedByAccountId: params.submittedByAccountId,
    isShared: true,
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`entries:${params.boardId}`);
}

export async function logScoreBatch(params: {
  boardId: string;
  memberId: string;
  memberName: string;
  items: Array<{
    metricId: string;
    metricName: string;
    basePoints: number;
    multiplier: number;
    note: string;
  }>;
  submittedByAccountId: string;
  submittedByName: string;
}): Promise<void> {
  if (params.items.length === 0) return;
  const ds = loadDataset();
  ensureBoardBuckets(ds, params.boardId);
  const cleanMemberName =
    clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Member';
  const cleanSubmittedBy =
    clampString(params.submittedByName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Teammate';
  const baseMs = Date.now();

  params.items.forEach((item, idx) => {
    const entryId = generateDemoId('score');
    const basePoints = clampNumber(
      item.basePoints,
      VALIDATION_LIMITS.MIN_BASE_POINTS,
      VALIDATION_LIMITS.MAX_BASE_POINTS
    );
    const multiplier = clampNumber(
      item.multiplier,
      VALIDATION_LIMITS.MIN_MULTIPLIER,
      VALIDATION_LIMITS.MAX_MULTIPLIER
    );
    const totalPoints = clampNumber(
      Math.round(basePoints * multiplier * 100) / 100,
      VALIDATION_LIMITS.MIN_TOTAL_POINTS,
      VALIDATION_LIMITS.MAX_TOTAL_POINTS
    );
    const ts = createDemoTimestamp(baseMs + idx);
    ds.entries[params.boardId][entryId] = {
      id: entryId,
      boardId: params.boardId,
      memberId: params.memberId,
      memberName: cleanMemberName,
      metricId: sanitizeDemoId(item.metricId),
      metricName: clampString(item.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
      basePoints,
      multiplier,
      totalPoints,
      note: clampString(item.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
      submittedByAccountId: params.submittedByAccountId,
      submittedByName: cleanSubmittedBy,
      lastEditedByAccountId: params.submittedByAccountId,
      isShared: true,
      createdAt: ts,
      updatedAt: ts,
    };
  });
  notifyChannels(`entries:${params.boardId}`);
}

export async function updateScoreEntry(params: {
  boardId: string;
  entryId: string;
  metricId: string;
  metricName: string;
  basePoints: number;
  multiplier: number;
  note: string;
  editedByAccountId: string;
}): Promise<void> {
  const ds = loadDataset();
  const existing = ds.entries[params.boardId]?.[params.entryId];
  if (!existing) return;
  const basePoints = clampNumber(
    params.basePoints,
    VALIDATION_LIMITS.MIN_BASE_POINTS,
    VALIDATION_LIMITS.MAX_BASE_POINTS
  );
  const multiplier = clampNumber(
    params.multiplier,
    VALIDATION_LIMITS.MIN_MULTIPLIER,
    VALIDATION_LIMITS.MAX_MULTIPLIER
  );
  const totalPoints = clampNumber(
    Math.round(basePoints * multiplier * 100) / 100,
    VALIDATION_LIMITS.MIN_TOTAL_POINTS,
    VALIDATION_LIMITS.MAX_TOTAL_POINTS
  );
  ds.entries[params.boardId][params.entryId] = {
    ...existing,
    metricId: sanitizeDemoId(params.metricId),
    metricName: clampString(params.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
    basePoints,
    multiplier,
    totalPoints,
    note: clampString(params.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
    lastEditedByAccountId: params.editedByAccountId,
    updatedAt: createDemoTimestamp(Date.now()),
  };
  notifyChannels(`entries:${params.boardId}`);
}

export async function deleteScoreEntry(boardId: string, entryId: string): Promise<void> {
  const ds = loadDataset();
  if (ds.entries[boardId]) {
    delete ds.entries[boardId][entryId];
    notifyChannels(`entries:${boardId}`);
  }
}

export async function addBoardMetric(params: {
  boardId: string;
  name: string;
  defaultPoints: number;
  multiplier: number;
  description: string;
  createdByAccountId: string;
}): Promise<BoardMetric> {
  const ds = loadDataset();
  ensureBoardBuckets(ds, params.boardId);
  const metricId = generateDemoId('metric');
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN);
  if (!cleanName) throw new Error('Rule name is required.');
  const nowTs = createDemoTimestamp(Date.now());
  const metric: BoardMetric = {
    id: metricId,
    boardId: params.boardId,
    name: cleanName,
    defaultPoints: clampNumber(
      params.defaultPoints,
      VALIDATION_LIMITS.MIN_BASE_POINTS,
      VALIDATION_LIMITS.MAX_BASE_POINTS
    ),
    multiplier: clampNumber(
      params.multiplier,
      VALIDATION_LIMITS.MIN_MULTIPLIER,
      VALIDATION_LIMITS.MAX_MULTIPLIER
    ),
    description: clampString(params.description, VALIDATION_LIMITS.MAX_METRIC_DESC_LEN),
    isShared: true,
    createdByAccountId: params.createdByAccountId,
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  ds.metrics[params.boardId][metricId] = metric;
  notifyChannels(`metrics:${params.boardId}`);
  return metric;
}

export async function updateBoardMetric(params: {
  boardId: string;
  metricId: string;
  name: string;
  defaultPoints: number;
  multiplier: number;
  description: string;
}): Promise<void> {
  const ds = loadDataset();
  const existing = ds.metrics[params.boardId]?.[params.metricId];
  if (!existing) return;
  ds.metrics[params.boardId][params.metricId] = {
    ...existing,
    name: clampString(params.name, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN),
    defaultPoints: clampNumber(
      params.defaultPoints,
      VALIDATION_LIMITS.MIN_BASE_POINTS,
      VALIDATION_LIMITS.MAX_BASE_POINTS
    ),
    multiplier: clampNumber(
      params.multiplier,
      VALIDATION_LIMITS.MIN_MULTIPLIER,
      VALIDATION_LIMITS.MAX_MULTIPLIER
    ),
    description: clampString(params.description, VALIDATION_LIMITS.MAX_METRIC_DESC_LEN),
    updatedAt: createDemoTimestamp(Date.now()),
  };
  notifyChannels(`metrics:${params.boardId}`);
}

export async function deleteBoardMetric(boardId: string, metricId: string): Promise<void> {
  const ds = loadDataset();
  if (ds.metrics[boardId]) {
    delete ds.metrics[boardId][metricId];
    notifyChannels(`metrics:${boardId}`);
  }
}

export async function applyRecruitmentStagePresets(params: {
  boardId: string;
  existingMetrics: BoardMetric[];
  actorAccountId: string;
}): Promise<void> {
  const ds = loadDataset();
  ensureBoardBuckets(ds, params.boardId);
  const nowTs = createDemoTimestamp(Date.now());
  for (const m of STARTER_METRICS_LIST) {
    const existingByName = params.existingMetrics.find(
      (ex) => ex.id === m.id || ex.name.trim().toLowerCase() === m.name.trim().toLowerCase()
    );
    const targetId = existingByName ? existingByName.id : m.id;
    const prev = ds.metrics[params.boardId][targetId];
    ds.metrics[params.boardId][targetId] = {
      id: targetId,
      boardId: params.boardId,
      name: m.name,
      defaultPoints: m.defaultPoints,
      multiplier: m.multiplier,
      description: m.description,
      isShared: true,
      createdByAccountId: prev?.createdByAccountId || sanitizeDemoId(params.actorAccountId || DEMO_ADMIN_ACCOUNT_ID),
      createdAt: prev?.createdAt || nowTs,
      updatedAt: nowTs,
    };
  }
  notifyChannels(`metrics:${params.boardId}`);
}

export async function updateBoardDetails(params: {
  boardId: string;
  name: string;
  description: string;
  scoringNotes: string;
  scoringPolicy?: ScoringPolicy;
  dailyTarget?: number;
}): Promise<void> {
  const ds = loadDataset();
  const existing = ds.boards[params.boardId];
  if (!existing) return;
  ds.boards[params.boardId] = {
    ...existing,
    name: clampString(params.name, VALIDATION_LIMITS.MAX_BOARD_NAME_LEN) || 'RK HR Team Scoreboard',
    description: clampString(params.description, VALIDATION_LIMITS.MAX_BOARD_DESC_LEN),
    scoringNotes: clampString(params.scoringNotes, VALIDATION_LIMITS.MAX_SCORING_NOTES_LEN),
    ...(params.scoringPolicy ? { scoringPolicy: params.scoringPolicy } : {}),
    ...(typeof params.dailyTarget === 'number' && Number.isFinite(params.dailyTarget)
      ? {
          dailyTarget: Math.round(
            clampNumber(
              params.dailyTarget,
              VALIDATION_LIMITS.MIN_DAILY_TARGET,
              VALIDATION_LIMITS.MAX_DAILY_TARGET
            )
          ),
        }
      : {}),
    updatedAt: createDemoTimestamp(Date.now()),
  };
  notifyChannels('boards', `board:${params.boardId}`);
}

export async function deleteBoard(rawBoardId: string): Promise<void> {
  const boardId = sanitizeDemoId(rawBoardId);
  const ds = loadDataset();
  delete ds.boards[boardId];
  delete ds.metrics[boardId];
  delete ds.members[boardId];
  delete ds.entries[boardId];
  delete ds.carryForwardSettings[boardId];
  delete ds.carryForwardMembers[boardId];
  delete ds.carryForwardEntries[boardId];
  delete ds.carryForwardAlerts[boardId];
  delete ds.carryForwardHolidays[boardId];
  notifyChannels('boards', `board:${boardId}`);
}

// ---------------------------------------------------------------------------
// Carry Forward Sheet
// ---------------------------------------------------------------------------

export function subscribeToCarryForwardSettings(
  boardId: string,
  onData: (settings: CarryForwardSettings | null) => void
): Unsubscribe {
  const cleanBoardId = sanitizeDemoId(boardId);
  return subscribeChannel(`cfSettings:${cleanBoardId}`, () => {
    const ds = loadDataset();
    onData(ds.carryForwardSettings[cleanBoardId] ?? null);
  });
}

export function subscribeToCarryForwardMembers(
  boardId: string,
  onData: (members: CarryForwardMember[]) => void
): Unsubscribe {
  const cleanBoardId = sanitizeDemoId(boardId);
  return subscribeChannel(`cfMembers:${cleanBoardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.carryForwardMembers[cleanBoardId] || {}).filter((m) => m.isShared);
    list.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.displayName.localeCompare(b.displayName);
    });
    onData(list);
  });
}

export function subscribeToCarryForwardEntries(
  boardId: string,
  onData: (entries: CarryForwardEntry[]) => void
): Unsubscribe {
  const cleanBoardId = sanitizeDemoId(boardId);
  return subscribeChannel(`cfEntries:${cleanBoardId}`, () => {
    const ds = loadDataset();
    onData(Object.values(ds.carryForwardEntries[cleanBoardId] || {}).filter((e) => e.isShared));
  });
}

export function subscribeToCarryForwardAlerts(
  boardId: string,
  onData: (alerts: CarryForwardAlert[]) => void
): Unsubscribe {
  const cleanBoardId = sanitizeDemoId(boardId);
  return subscribeChannel(`cfAlerts:${cleanBoardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.carryForwardAlerts[cleanBoardId] || {}).filter((a) => a.isShared);
    list.sort((a, b) => {
      const diff = (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      if (diff !== 0) return diff;
      return b.dateKey.localeCompare(a.dateKey);
    });
    onData(list);
  });
}

export function subscribeToCarryForwardHolidays(
  boardId: string,
  onData: (holidays: CarryForwardHoliday[]) => void
): Unsubscribe {
  const cleanBoardId = sanitizeDemoId(boardId);
  return subscribeChannel(`cfHolidays:${cleanBoardId}`, () => {
    const ds = loadDataset();
    const list = Object.values(ds.carryForwardHolidays[cleanBoardId] || {}).filter((h) => h.isShared);
    list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    onData(list);
  });
}

export async function autoLinkCarryForwardColumnForAccount(params: {
  boardId: string;
  accountId: string;
  displayName: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const accountId = sanitizeDemoId(params.accountId);
  const cleanName = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const norm = normalizeNameKey(cleanName);
  const firstWord = norm.split(' ')[0] || '';
  if (!norm || accountId === ADMIN_ACCOUNT_ID) return;

  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const cols = Object.values(ds.carryForwardMembers[boardId]);
  if (cols.some((c) => c.linkedAccountId === accountId)) return;

  const maxOrder = cols.reduce((max, c) => (c.sortOrder > max ? c.sortOrder : max), 0);
  const nowTs = createDemoTimestamp(Date.now());
  for (const col of cols) {
    if (col.linkedAccountId) continue;
    const colKey = normalizeNameKey(col.matchKey || col.displayName);
    if (colKey && (colKey === norm || colKey === firstWord)) {
      ds.carryForwardMembers[boardId][col.columnId] = {
        ...col,
        linkedAccountId: accountId,
        updatedByAccountId: accountId,
        updatedAt: nowTs,
      };
      notifyChannels(`cfMembers:${boardId}`);
      return;
    }
  }
  if (ds.workspaceProfiles[accountId]?.isAdmin === true) return;

  const columnId = sanitizeDemoId(`cf-${accountId}`);
  ds.carryForwardMembers[boardId][columnId] = {
    columnId,
    boardId,
    displayName: cleanName,
    matchKey: clampString(norm || cleanName.toLowerCase(), VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN),
    linkedAccountId: accountId,
    sortOrder: Math.min(1000, maxOrder + 1),
    trackingStartDate: toLocalDateKey(new Date()),
    scheduleMode: 'full',
    customDailyTarget: -1,
    tempHalfDayRanges: [],
    updatedByAccountId: accountId,
    isShared: true,
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfMembers:${boardId}`);
}

export async function syncCarryForwardAccountLinks(params: {
  boardId: string;
  members: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  actorAccountId: string;
  isAdmin: boolean;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const actorId = sanitizeDemoId(params.actorAccountId);
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  let changed = false;
  const nowTs = createDemoTimestamp(Date.now());

  for (const col of params.members) {
    if (col.linkedAccountId) continue;
    const matched = findMatchingAccountIdForColumn({
      matchKey: col.matchKey,
      displayName: col.displayName,
      workspaceProfiles: [],
      boardMembers: params.boardMembers,
    });
    if (!matched) continue;
    if (!params.isAdmin && matched !== actorId) continue;
    if (ds.carryForwardMembers[boardId][col.columnId]) {
      ds.carryForwardMembers[boardId][col.columnId] = {
        ...ds.carryForwardMembers[boardId][col.columnId],
        linkedAccountId: sanitizeDemoId(matched),
        updatedByAccountId: actorId,
        updatedAt: nowTs,
      };
      changed = true;
    }
  }
  if (changed) notifyChannels(`cfMembers:${boardId}`);
}

export async function seedDecember2026CarryForwardSheet(params: {
  boardId: string;
  adminAccountId: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  const existing = ds.carryForwardSettings[boardId];
  if (existing?.seededDec2026) return;
  const nowTs = createDemoTimestamp(Date.now());
  ds.carryForwardSettings[boardId] = {
    boardId,
    fullDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.fullDayTarget,
    halfDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget,
    leaveTarget: DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget,
    trackingStartDate: DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
    seededDec2026: true,
    leaveCheckInEnabled: true,
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfSettings:${boardId}`);
}

export async function updateCarryForwardSettings(params: {
  boardId: string;
  adminAccountId: string;
  fullDayTarget: number;
  halfDayTarget: number;
  leaveTarget: number;
  trackingStartDate: string;
  leaveCheckInEnabled?: boolean;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  const existing = ds.carryForwardSettings[boardId];
  const nowTs = createDemoTimestamp(Date.now());
  ds.carryForwardSettings[boardId] = {
    boardId,
    fullDayTarget: Math.round(clampNumber(params.fullDayTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)),
    halfDayTarget: Math.round(clampNumber(params.halfDayTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)),
    leaveTarget: Math.round(clampNumber(params.leaveTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)),
    trackingStartDate: isValidDateKey(params.trackingStartDate)
      ? params.trackingStartDate.trim()
      : DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
    seededDec2026: existing?.seededDec2026 ?? true,
    leaveCheckInEnabled:
      typeof params.leaveCheckInEnabled === 'boolean'
        ? params.leaveCheckInEnabled
        : existing?.leaveCheckInEnabled ?? true,
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfSettings:${boardId}`);
}

export async function migrateLegacyCarryForwardSettings(): Promise<void> {
  // Demo datasets are already created in the latest schema
}

export async function setCarryForwardLeaveCheckInEnabled(params: {
  boardId: string;
  adminAccountId: string;
  enabled: boolean;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  const existing = ds.carryForwardSettings[boardId];
  const nowTs = createDemoTimestamp(Date.now());
  ds.carryForwardSettings[boardId] = {
    boardId,
    fullDayTarget: existing?.fullDayTarget ?? DEFAULT_CARRY_FORWARD_CONFIG.fullDayTarget,
    halfDayTarget: existing?.halfDayTarget ?? DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget,
    leaveTarget: existing?.leaveTarget ?? DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget,
    trackingStartDate: existing?.trackingStartDate ?? DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
    seededDec2026: existing?.seededDec2026 ?? true,
    leaveCheckInEnabled: Boolean(params.enabled),
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfSettings:${boardId}`);
}

export async function addCarryForwardColumn(params: {
  boardId: string;
  adminAccountId: string;
  displayName: string;
  linkedAccountId?: string;
  sortOrder: number;
  trackingStartDate?: string;
  scheduleMode?: CarryForwardScheduleMode;
  customDailyTarget?: number;
}): Promise<string> {
  const boardId = sanitizeDemoId(params.boardId);
  const displayName = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  if (!displayName) throw new Error('Please enter a recruiter name.');
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const matchKey = clampString(
    normalizeNameKey(displayName) || displayName.toLowerCase(),
    VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN
  );
  const columnId = sanitizeDemoId(`cf-${matchKey.replace(/\s+/g, '-')}-${Date.now().toString(36).slice(-4)}`);
  const nowTs = createDemoTimestamp(Date.now());
  ds.carryForwardMembers[boardId][columnId] = {
    columnId,
    boardId,
    displayName,
    matchKey,
    linkedAccountId: params.linkedAccountId ? sanitizeDemoId(params.linkedAccountId) : '',
    sortOrder: Math.round(clampNumber(params.sortOrder, 0, 1000)),
    trackingStartDate:
      params.trackingStartDate && isValidDateKey(params.trackingStartDate)
        ? params.trackingStartDate.trim()
        : DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
    scheduleMode: params.scheduleMode === 'half' ? 'half' : 'full',
    customDailyTarget:
      typeof params.customDailyTarget === 'number' && params.customDailyTarget >= 0
        ? Math.round(clampNumber(params.customDailyTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
        : -1,
    tempHalfDayRanges: [],
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    isShared: true,
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfMembers:${boardId}`);
  return columnId;
}

export async function updateCarryForwardColumn(params: {
  boardId: string;
  columnId: string;
  adminAccountId: string;
  displayName?: string;
  linkedAccountId?: string;
  sortOrder?: number;
  trackingStartDate?: string;
  scheduleMode?: CarryForwardScheduleMode;
  customDailyTarget?: number;
  tempHalfDayRanges?: TempHalfDayRange[];
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const columnId = sanitizeDemoId(params.columnId);
  const ds = loadDataset();
  const existing = ds.carryForwardMembers[boardId]?.[columnId];
  if (!existing) return;

  const updated: CarryForwardMember = {
    ...existing,
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    updatedAt: createDemoTimestamp(Date.now()),
  };
  if (params.displayName !== undefined) {
    const clean = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
    if (!clean) throw new Error('Name cannot be empty.');
    updated.displayName = clean;
    updated.matchKey = clampString(
      normalizeNameKey(clean) || clean.toLowerCase(),
      VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN
    );
  }
  if (params.linkedAccountId !== undefined) {
    updated.linkedAccountId = params.linkedAccountId ? sanitizeDemoId(params.linkedAccountId) : '';
  }
  if (params.sortOrder !== undefined) {
    updated.sortOrder = Math.round(clampNumber(params.sortOrder, 0, 1000));
  }
  if (params.trackingStartDate !== undefined && isValidDateKey(params.trackingStartDate)) {
    updated.trackingStartDate = params.trackingStartDate.trim();
  }
  if (params.scheduleMode !== undefined) {
    updated.scheduleMode = params.scheduleMode === 'half' ? 'half' : 'full';
  }
  if (params.customDailyTarget !== undefined) {
    updated.customDailyTarget =
      params.customDailyTarget >= 0
        ? Math.round(clampNumber(params.customDailyTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
        : -1;
  }
  if (params.tempHalfDayRanges !== undefined) {
    updated.tempHalfDayRanges = sanitizeTempRanges(params.tempHalfDayRanges);
  }
  ds.carryForwardMembers[boardId][columnId] = updated;
  notifyChannels(`cfMembers:${boardId}`);
}

export async function deleteCarryForwardColumn(params: {
  boardId: string;
  columnId: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const columnId = sanitizeDemoId(params.columnId);
  const ds = loadDataset();
  if (ds.carryForwardMembers[boardId]) delete ds.carryForwardMembers[boardId][columnId];
  if (ds.carryForwardEntries[boardId]) {
    for (const [eId, entry] of Object.entries(ds.carryForwardEntries[boardId])) {
      if (entry.columnId === columnId) delete ds.carryForwardEntries[boardId][eId];
    }
  }
  if (ds.carryForwardAlerts[boardId]) {
    for (const [aId, alert] of Object.entries(ds.carryForwardAlerts[boardId])) {
      if (alert.columnId === columnId) delete ds.carryForwardAlerts[boardId][aId];
    }
  }
  notifyChannels(`cfMembers:${boardId}`, `cfEntries:${boardId}`, `cfAlerts:${boardId}`);
}

export async function deleteCarryForwardColumnsForAccount(params: {
  boardId: string;
  accountId: string;
}): Promise<number> {
  const boardId = sanitizeDemoId(params.boardId);
  const cleanAccountId = sanitizeDemoId(params.accountId);
  const ds = loadDataset();
  if (!cleanAccountId || !ds.carryForwardMembers[boardId]) return 0;
  const fallbackColId = sanitizeDemoId(`cf-${cleanAccountId}`);
  const matchedIds = Object.values(ds.carryForwardMembers[boardId])
    .filter((c) => c.linkedAccountId === cleanAccountId || c.columnId === fallbackColId)
    .map((c) => c.columnId);
  for (const colId of matchedIds) {
    await deleteCarryForwardColumn({ boardId, columnId: colId });
  }
  return matchedIds.length;
}

export async function cleanupOrphanedCarryForwardColumns(params: {
  boardId: string;
  cfMembers: CarryForwardMember[];
  boardMembers: BoardMember[];
}): Promise<number> {
  if (params.boardMembers.length === 0) return 0;
  const orphaned = findOrphanedCarryForwardColumns({
    cfMembers: params.cfMembers,
    boardMembers: params.boardMembers,
  });
  for (const col of orphaned) {
    await deleteCarryForwardColumn({ boardId: params.boardId, columnId: col.columnId });
  }
  return orphaned.length;
}

export async function upsertCarryForwardCell(params: {
  boardId: string;
  columnId: string;
  dateKey: string;
  status: CarryForwardEntryStatus;
  dayMode: CarryForwardDayMode;
  doneCount: number;
  note: string;
  actorAccountId: string;
  isAdmin: boolean;
  source?: CarryForwardEntrySource;
  targetOverride?: number;
  highlighted?: boolean;
}): Promise<void> {
  if (!isValidDateKey(params.dateKey)) throw new Error('Invalid date format.');
  const boardId = sanitizeDemoId(params.boardId);
  const columnId = sanitizeDemoId(params.columnId);
  const dateKey = params.dateKey.trim();
  const entryId = buildEntryId(dateKey, columnId);
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const existing = ds.carryForwardEntries[boardId][entryId];
  const nowTs = createDemoTimestamp(Date.now());
  const status: CarryForwardEntryStatus = params.status === 'leave' ? 'leave' : 'logged';
  const dayMode: CarryForwardDayMode =
    params.dayMode === 'half' || params.dayMode === 'full' ? params.dayMode : 'auto';
  const doneCount =
    status === 'leave'
      ? 0
      : Math.round(clampNumber(params.doneCount, 0, VALIDATION_LIMITS.MAX_CF_TARGET));

  ds.carryForwardEntries[boardId][entryId] = {
    entryId,
    boardId,
    dateKey,
    columnId,
    status,
    dayMode,
    doneCount,
    targetOverride:
      params.isAdmin && params.targetOverride !== undefined
        ? params.targetOverride >= 0
          ? Math.round(clampNumber(params.targetOverride, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
          : -1
        : existing?.targetOverride ?? -1,
    highlighted:
      params.isAdmin && params.highlighted !== undefined
        ? Boolean(params.highlighted)
        : existing?.highlighted ?? false,
    source: params.source || (params.isAdmin ? 'admin' : 'manual'),
    note: clampString(params.note || '', VALIDATION_LIMITS.MAX_CF_NOTE_LEN),
    updatedByAccountId: sanitizeDemoId(params.actorAccountId),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfEntries:${boardId}`);
}

export async function clearCarryForwardCell(params: {
  boardId: string;
  columnId: string;
  dateKey: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const entryId = buildEntryId(params.dateKey.trim(), params.columnId);
  const ds = loadDataset();
  if (ds.carryForwardEntries[boardId]) {
    delete ds.carryForwardEntries[boardId][entryId];
    notifyChannels(`cfEntries:${boardId}`);
  }
}

export async function saveCarryForwardDateBatch(params: {
  boardId: string;
  dateKey: string;
  adminAccountId: string;
  items: Array<{
    columnId: string;
    status: CarryForwardEntryStatus;
    dayMode: CarryForwardDayMode;
    doneCount: number;
    note?: string;
  }>;
}): Promise<number> {
  if (!isValidDateKey(params.dateKey)) throw new Error('Invalid date format.');
  const boardId = sanitizeDemoId(params.boardId);
  const validItems = params.items.filter((i) => Boolean(i.columnId));
  if (validItems.length === 0) return 0;
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const nowTs = createDemoTimestamp(Date.now());
  const dateKey = params.dateKey.trim();

  for (const item of validItems) {
    const columnId = sanitizeDemoId(item.columnId);
    const entryId = buildEntryId(dateKey, columnId);
    const existing = ds.carryForwardEntries[boardId][entryId];
    const status: CarryForwardEntryStatus = item.status === 'leave' ? 'leave' : 'logged';
    const dayMode: CarryForwardDayMode =
      item.dayMode === 'half' || item.dayMode === 'full' ? item.dayMode : 'auto';
    const doneCount =
      status === 'leave'
        ? 0
        : Math.round(clampNumber(item.doneCount, 0, VALIDATION_LIMITS.MAX_CF_TARGET));

    ds.carryForwardEntries[boardId][entryId] = {
      entryId,
      boardId,
      dateKey,
      columnId,
      status,
      dayMode,
      doneCount,
      targetOverride: existing?.targetOverride ?? -1,
      highlighted: existing?.highlighted ?? false,
      source: 'admin',
      note:
        item.note !== undefined
          ? clampString(item.note, VALIDATION_LIMITS.MAX_CF_NOTE_LEN)
          : existing?.note ?? '',
      updatedByAccountId: sanitizeDemoId(params.adminAccountId),
      isShared: true,
      createdAt: existing?.createdAt || nowTs,
      updatedAt: nowTs,
    };
  }
  notifyChannels(`cfEntries:${boardId}`);
  return validItems.length;
}

export async function submitLeaveCheckInBatch(params: {
  boardId: string;
  columnId: string;
  memberName: string;
  actorAccountId: string;
  items: Array<{
    dateKey: string;
    reportedStatus: CarryForwardReportedStatus;
    doneCount: number;
    note: string;
  }>;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const columnId = sanitizeDemoId(params.columnId);
  const actorId = sanitizeDemoId(params.actorAccountId);
  const memberName = clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  if (!memberName || params.items.length === 0) return;

  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const baseMs = Date.now();
  params.items.forEach((item, idx) => {
    if (!isValidDateKey(item.dateKey)) return;
    const dateKey = item.dateKey.trim();
    const isLeave = item.reportedStatus === 'leave';
    const dayMode: CarryForwardDayMode = isLeave
      ? 'auto'
      : item.reportedStatus === 'half'
      ? 'half'
      : 'full';
    const doneCount = isLeave
      ? 0
      : Math.round(clampNumber(item.doneCount, 0, VALIDATION_LIMITS.MAX_CF_TARGET));
    const note = clampString(item.note || '', VALIDATION_LIMITS.MAX_CF_NOTE_LEN);
    const ts = createDemoTimestamp(baseMs + idx);
    const entryId = buildEntryId(dateKey, columnId);
    ds.carryForwardEntries[boardId][entryId] = {
      entryId,
      boardId,
      dateKey,
      columnId,
      status: isLeave ? 'leave' : 'logged',
      dayMode,
      doneCount,
      targetOverride: -1,
      highlighted: false,
      source: 'checkin',
      note,
      updatedByAccountId: actorId,
      isShared: true,
      createdAt: ts,
      updatedAt: ts,
    };
    const alertId = sanitizeDemoId(`alert-${dateKey}-${columnId}-${Date.now().toString(36).slice(-4)}-${idx}`);
    ds.carryForwardAlerts[boardId][alertId] = {
      alertId,
      boardId,
      columnId,
      memberName,
      dateKey,
      reportedStatus: item.reportedStatus,
      doneCount,
      note,
      status: 'unread',
      createdByAccountId: actorId,
      isShared: true,
      createdAt: ts,
      updatedAt: ts,
    };
  });
  notifyChannels(`cfEntries:${boardId}`, `cfAlerts:${boardId}`);
}

export async function markCarryForwardAlertRead(params: {
  boardId: string;
  alertId: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const alertId = sanitizeDemoId(params.alertId);
  const ds = loadDataset();
  if (ds.carryForwardAlerts[boardId]?.[alertId]) {
    ds.carryForwardAlerts[boardId][alertId] = {
      ...ds.carryForwardAlerts[boardId][alertId],
      status: 'read',
      updatedAt: createDemoTimestamp(Date.now()),
    };
    notifyChannels(`cfAlerts:${boardId}`);
  }
}

export async function markAllCarryForwardAlertsRead(params: {
  boardId: string;
  alertIds: string[];
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  if (!ds.carryForwardAlerts[boardId] || params.alertIds.length === 0) return;
  const nowTs = createDemoTimestamp(Date.now());
  for (const rawId of params.alertIds) {
    const id = sanitizeDemoId(rawId);
    if (ds.carryForwardAlerts[boardId][id]) {
      ds.carryForwardAlerts[boardId][id] = {
        ...ds.carryForwardAlerts[boardId][id],
        status: 'read',
        updatedAt: nowTs,
      };
    }
  }
  notifyChannels(`cfAlerts:${boardId}`);
}

export async function upsertCarryForwardHoliday(params: {
  boardId: string;
  dateKey: string;
  label: string;
  adminAccountId: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const dateKey = params.dateKey.trim();
  if (!isValidDateKey(dateKey)) throw new Error('Please select a valid holiday date.');
  const label = clampString(params.label || '', VALIDATION_LIMITS.MAX_CF_HOLIDAY_LABEL_LEN);
  if (!label) throw new Error('Please enter a holiday name (for example: Christmas).');
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const existing = ds.carryForwardHolidays[boardId][dateKey];
  const nowTs = createDemoTimestamp(Date.now());
  ds.carryForwardHolidays[boardId][dateKey] = {
    dateKey,
    boardId,
    label,
    updatedByAccountId: sanitizeDemoId(params.adminAccountId),
    isShared: true,
    createdAt: existing?.createdAt || nowTs,
    updatedAt: nowTs,
  };
  notifyChannels(`cfHolidays:${boardId}`);
}

export async function deleteCarryForwardHoliday(params: {
  boardId: string;
  dateKey: string;
}): Promise<void> {
  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  if (ds.carryForwardHolidays[boardId]) {
    delete ds.carryForwardHolidays[boardId][params.dateKey.trim()];
    notifyChannels(`cfHolidays:${boardId}`);
  }
}

export async function syncMissingTeamColumnsToCarryForward(params: {
  boardId: string;
  adminAccountId: string;
  cfMembers: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  trackingStartDate?: string;
}): Promise<number> {
  const missing = findMissingTeamMembersForCarryForward({
    cfMembers: params.cfMembers,
    workspaceProfiles: params.workspaceProfiles,
    boardMembers: params.boardMembers,
  });
  if (missing.length === 0) return 0;

  const boardId = sanitizeDemoId(params.boardId);
  const ds = loadDataset();
  ensureBoardBuckets(ds, boardId);
  const nowTs = createDemoTimestamp(Date.now());
  const startDate =
    params.trackingStartDate && isValidDateKey(params.trackingStartDate)
      ? params.trackingStartDate.trim()
      : toLocalDateKey(new Date());
  let maxOrder = params.cfMembers.reduce((max, c) => (c.sortOrder > max ? c.sortOrder : max), 0);
  for (const candidate of missing) {
    maxOrder += 1;
    const cleanName = clampString(candidate.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
    const columnId = sanitizeDemoId(`cf-${candidate.accountId}`);
    ds.carryForwardMembers[boardId][columnId] = {
      columnId,
      boardId,
      displayName: cleanName,
      matchKey: clampString(normalizeNameKey(cleanName) || cleanName.toLowerCase(), VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN),
      linkedAccountId: sanitizeDemoId(candidate.accountId),
      sortOrder: Math.min(1000, maxOrder),
      trackingStartDate: startDate,
      scheduleMode: 'full',
      customDailyTarget: -1,
      tempHalfDayRanges: [],
      updatedByAccountId: sanitizeDemoId(params.adminAccountId),
      isShared: true,
      createdAt: nowTs,
      updatedAt: nowTs,
    };
  }
  notifyChannels(`cfMembers:${boardId}`);
  return missing.length;
}
