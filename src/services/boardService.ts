import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, isDemoMode, OperationType } from '../firebase';
import * as demoStore from './demoStore';
import {
  AccountRecord,
  AccountSession,
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  ALL_STARTER_METRICS,
  AdminPermissions,
  BoardMember,
  BoardMetric,
  CarryForwardAlert,
  CarryForwardDayMode,
  CarryForwardEntry,
  CarryForwardEntrySource,
  CarryForwardEntryStatus,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardReportedStatus,
  CarryForwardScheduleMode,
  CarryForwardSettings,
  isPrimaryAdmin,
  isRetiredMetric,
  MEMBER_COLOR_PALETTE,
  PasswordResetRequest,
  ScoreBoard,
  ScoreEntry,
  ScoringPolicy,
  TempHalfDayRange,
  VALIDATION_LIMITS,
  WorkspaceProfile,
} from '../types';
import {
  hashPasswordWithSalt,
  validatePasswordInput,
  verifyPasswordHash,
} from '../utils/authLogic';
import {
  DEC_2026_SEED_COLUMNS,
  DEC_2026_SEED_ROWS,
  DEFAULT_CARRY_FORWARD_CONFIG,
  DecSeedCellSpec,
  findMatchingAccountIdForColumn,
  findMissingTeamMembersForCarryForward,
  findOrphanedCarryForwardColumns,
  getBoardMemberAccountId,
  normalizeNameKey,
  toLocalDateKey,
} from '../utils/carryForward';

export { hashPasswordWithSalt };

const SESSION_STORAGE_KEY = 'pointledger_account_session_v1';

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, VALIDATION_LIMITS.MAX_ID_LEN);
  return cleaned || 'board-1';
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return sanitizeId(`${prefix}-${ts}-${rand}`);
}

export function pickMemberColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return MEMBER_COLOR_PALETTE[Math.abs(hash) % MEMBER_COLOR_PALETTE.length];
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(max, Math.max(min, val));
}

export async function hashEmail(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic 64-hex digest if SubtleCrypto unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const parts: string[] = [];
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < normalized.length; i++) {
      h1 ^= normalized.charCodeAt(i) + round;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= h1 >>> 13;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    parts.push((h1 >>> 0).toString(16).padStart(8, '0'));
  }
  return parts.join('').slice(0, 64);
}

export function loadStoredSession(): AccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AccountSession;
    if (!parsed?.accountId || !parsed?.name || !parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AccountSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export type AdminPasswordMode = 'env' | 'claimed' | 'setup_required';

export interface AdminPasswordStatus {
  configured: boolean;
  mode: AdminPasswordMode;
  backend: 'server' | 'firestore';
}

export interface AccountAuthLookup {
  email: string;
  accountId: string;
  emailHash: string;
  isAdminEmail: boolean;
  exists: boolean;
  name: string;
  department: string;
  hasPassword: boolean;
  passwordResetUnlocked: boolean;
}

export type LoginAuthMode =
  | 'signin'
  | 'signup'
  | 'reset_unlocked'
  | 'admin_signin'
  | 'admin_setup';

export async function getAdminPasswordStatus(): Promise<AdminPasswordStatus> {
  if (isDemoMode) {
    return { configured: true, mode: 'env', backend: 'firestore' };
  }
  try {
    const res = await fetch('/api/auth/admin-status', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { configured: false, mode: 'setup_required', backend: 'firestore' };
    }
    const data = (await res.json()) as Partial<AdminPasswordStatus>;
    if (data.mode === 'env' || data.mode === 'claimed' || data.mode === 'setup_required') {
      return {
        configured: Boolean(data.configured),
        mode: data.mode,
        backend: 'server',
      };
    }
    return { configured: false, mode: 'setup_required', backend: 'firestore' };
  } catch {
    return { configured: false, mode: 'setup_required', backend: 'firestore' };
  }
}

export async function setupAdminPassword(password: string): Promise<void> {
  validatePasswordInput(password);
  if (isDemoMode) return;
  const res = await fetch('/api/auth/admin-setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Unable to set up admin password.');
  }
}

export async function verifyAdminPassword(password: string): Promise<void> {
  if (!password) {
    throw new Error('Please enter the admin password.');
  }
  if (isDemoMode) return;
  const res = await fetch('/api/auth/admin-verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Incorrect admin password.');
  }
}

export async function changeServerAdminPassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  if (!params.currentPassword) {
    throw new Error('Please enter your current password.');
  }
  validatePasswordInput(params.newPassword);
  if (isDemoMode) return;
  const res = await fetch('/api/auth/admin-change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      currentPassword: params.currentPassword,
      newPassword: params.newPassword,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Unable to update admin password.');
  }
}

export async function lookupAccountAuthState(rawEmail: string): Promise<AccountAuthLookup> {
  if (isDemoMode) return demoStore.lookupAccountAuthState(rawEmail, hashEmail);
  const cleanEmail = clampString(rawEmail.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const emailHash = await hashEmail(cleanEmail);
  const accountId = sanitizeId(`acct-${emailHash.slice(0, 32)}`);
  const isAdminEmail = cleanEmail === ADMIN_EMAIL.toLowerCase();
  const accountPath = `accounts/${accountId}`;

  let existingAccount: AccountRecord | null = null;
  try {
    const snap = await getDoc(doc(db, 'accounts', accountId));
    if (snap.exists()) {
      existingAccount = snap.data() as AccountRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, accountPath);
  }

  return {
    email: cleanEmail,
    accountId,
    emailHash,
    isAdminEmail,
    exists: Boolean(existingAccount),
    name: existingAccount?.name || (isAdminEmail ? 'RK HR Admin' : ''),
    department: existingAccount?.department || (isAdminEmail ? 'Leadership' : ''),
    hasPassword: Boolean(
      existingAccount?.hasPassword &&
        existingAccount?.passwordSalt &&
        existingAccount?.passwordHash
    ),
    passwordResetUnlocked: Boolean(existingAccount?.passwordResetUnlocked),
  };
}

export async function authenticateOrCreateAccount(params: {
  name: string;
  email: string;
  department: string;
  password: string;
  mode: LoginAuthMode;
  currentBoardId: string;
}): Promise<AccountSession> {
  if (isDemoMode) return demoStore.authenticateOrCreateAccount(params, hashEmail);
  const cleanEmail = clampString(params.email.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const isAdminEmail = cleanEmail === ADMIN_EMAIL.toLowerCase();
  const emailHash = await hashEmail(cleanEmail);
  const accountId = sanitizeId(`acct-${emailHash.slice(0, 32)}`);
  const accountRef = doc(db, 'accounts', accountId);
  const accountPath = `accounts/${accountId}`;

  let existingAccount: AccountRecord | null = null;
  try {
    const snap = await getDoc(accountRef);
    if (snap.exists()) {
      existingAccount = snap.data() as AccountRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, accountPath);
  }

  const fallbackName = isAdminEmail ? 'RK HR Admin' : existingAccount?.name || '';
  const cleanName = clampString(params.name || fallbackName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const cleanDept = clampString(
    params.department || existingAccount?.department || (isAdminEmail ? 'Leadership' : ''),
    VALIDATION_LIMITS.MAX_DEPARTMENT_LEN
  );

  if (!cleanName) throw new Error('Please enter your name.');

  let nextPasswordFields: Record<string, unknown> = {};
  let sessionHasPassword = Boolean(existingAccount?.hasPassword);

  if (isAdminEmail) {
    const adminStatus = await getAdminPasswordStatus();
    if (adminStatus.backend === 'server') {
      if (params.mode === 'admin_setup') {
        await setupAdminPassword(params.password);
        const { salt, hash } = await hashPasswordWithSalt(validatePasswordInput(params.password));
        nextPasswordFields = {
          hasPassword: true,
          passwordSalt: salt,
          passwordHash: hash,
          passwordResetUnlocked: false,
          passwordUpdatedAt: serverTimestamp(),
        };
      } else {
        await verifyAdminPassword(params.password);
      }
      sessionHasPassword = true;
    } else if (
      params.mode === 'admin_setup' ||
      (params.mode === 'reset_unlocked' && existingAccount?.passwordResetUnlocked === true) ||
      !(existingAccount?.hasPassword && existingAccount.passwordSalt && existingAccount.passwordHash)
    ) {
      const validPassword = validatePasswordInput(params.password);
      const { salt, hash } = await hashPasswordWithSalt(validPassword);
      nextPasswordFields = {
        hasPassword: true,
        passwordSalt: salt,
        passwordHash: hash,
        passwordResetUnlocked: false,
        passwordUpdatedAt: serverTimestamp(),
      };
      sessionHasPassword = true;
    } else {
      if (!params.password) {
        throw new Error('Please enter the admin password.');
      }
      const ok = await verifyPasswordHash(
        params.password,
        existingAccount.passwordSalt,
        existingAccount.passwordHash
      );
      if (!ok) {
        throw new Error('Incorrect admin password.');
      }
      sessionHasPassword = true;
    }
  } else if (params.mode === 'signup') {
    const validPassword = validatePasswordInput(params.password);
    const { salt, hash } = await hashPasswordWithSalt(validPassword);
    nextPasswordFields = {
      hasPassword: true,
      passwordSalt: salt,
      passwordHash: hash,
      passwordResetUnlocked: false,
      passwordUpdatedAt: serverTimestamp(),
    };
    sessionHasPassword = true;
  } else if (params.mode === 'reset_unlocked') {
    if (!existingAccount?.passwordResetUnlocked) {
      throw new Error('This account has not been unlocked for password reset yet.');
    }
    const validPassword = validatePasswordInput(params.password);
    const { salt, hash } = await hashPasswordWithSalt(validPassword);
    nextPasswordFields = {
      hasPassword: true,
      passwordSalt: salt,
      passwordHash: hash,
      passwordResetUnlocked: false,
      passwordUpdatedAt: serverTimestamp(),
    };
    sessionHasPassword = true;
  } else if (existingAccount?.hasPassword && existingAccount.passwordSalt && existingAccount.passwordHash) {
    if (!params.password) {
      throw new Error('Please enter your password.');
    }
    const ok = await verifyPasswordHash(
      params.password,
      existingAccount.passwordSalt,
      existingAccount.passwordHash
    );
    if (!ok) {
      throw new Error('Incorrect password. Try again or request a reset.');
    }
    sessionHasPassword = true;
  } else if (existingAccount) {
    // Existing teammate migrating without a password yet: allow optional password creation
    if (params.password) {
      const validPassword = validatePasswordInput(params.password);
      const { salt, hash } = await hashPasswordWithSalt(validPassword);
      nextPasswordFields = {
        hasPassword: true,
        passwordSalt: salt,
        passwordHash: hash,
        passwordResetUnlocked: false,
        passwordUpdatedAt: serverTimestamp(),
      };
      sessionHasPassword = true;
    } else {
      sessionHasPassword = false;
    }
  } else {
    throw new Error('Please create a password for your new account.');
  }

  const joined = existingAccount?.joinedBoardIds ? [...existingAccount.joinedBoardIds] : [];
  if (!joined.includes(params.currentBoardId)) {
    joined.unshift(params.currentBoardId);
  }
  const boundedJoined = joined.slice(0, 20);

  try {
    if (existingAccount) {
      await updateDoc(accountRef, {
        name: cleanName,
        department: cleanDept || existingAccount.department || '',
        joinedBoardIds: boundedJoined,
        ...nextPasswordFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(accountRef, {
        accountId,
        name: cleanName,
        emailHash,
        department: cleanDept,
        joinedBoardIds: boundedJoined,
        ...nextPasswordFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingAccount ? OperationType.UPDATE : OperationType.CREATE,
      accountPath
    );
  }

  // Keep the zero-PII workspace directory in sync so Admins can see all signed-in accounts
  await upsertWorkspaceProfile({
    accountId,
    name: cleanName,
    department: cleanDept || existingAccount?.department || '',
    hasPassword: sessionHasPassword,
  }).catch(() => {});

  // Ensure the signed-in user is also listed or updated on the current board
  const memberId = sanitizeId(`member-${accountId}`);
  const memberRef = doc(db, 'boards', params.currentBoardId, 'members', memberId);
  const memberPath = `boards/${params.currentBoardId}/members/${memberId}`;

  try {
    const memberSnap = await getDoc(memberRef);
    if (memberSnap.exists()) {
      await updateDoc(memberRef, {
        name: cleanName,
        role: cleanDept || (memberSnap.data()?.role as string) || '',
        linkedAccountId: accountId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(memberRef, {
        boardId: params.currentBoardId,
        name: cleanName,
        role: cleanDept || 'Teammate',
        avatarColor: pickMemberColor(cleanName),
        addedByAccountId: accountId,
        linkedAccountId: accountId,
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }

  // Non-fatal: link any matching preloaded Carry Forward column for this returning/new account
  await autoLinkCarryForwardColumnForAccount({
    boardId: params.currentBoardId,
    accountId,
    displayName: cleanName,
  }).catch(() => {});

  const session: AccountSession = {
    accountId,
    name: cleanName,
    email: cleanEmail,
    department: cleanDept,
    hasPassword: sessionHasPassword,
  };
  saveStoredSession(session);
  return session;
}

async function writeAccountPasswordHashToFirestore(params: {
  session: AccountSession;
  newPassword: string;
}): Promise<AccountSession> {
  const validPassword = validatePasswordInput(params.newPassword);
  const { salt, hash } = await hashPasswordWithSalt(validPassword);
  const path = `accounts/${params.session.accountId}`;

  try {
    await updateDoc(doc(db, 'accounts', params.session.accountId), {
      hasPassword: true,
      passwordSalt: salt,
      passwordHash: hash,
      passwordResetUnlocked: false,
      passwordUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const updated: AccountSession = { ...params.session, hasPassword: true };
  saveStoredSession(updated);
  await upsertWorkspaceProfile({
    accountId: updated.accountId,
    name: updated.name,
    department: updated.department,
    hasPassword: true,
  }).catch(() => {});
  return updated;
}

export async function setAccountPassword(params: {
  session: AccountSession;
  newPassword: string;
}): Promise<AccountSession> {
  const validPassword = validatePasswordInput(params.newPassword);
  if (isDemoMode) return demoStore.setAccountPassword(params.session);

  if (isPrimaryAdmin(params.session)) {
    const adminStatus = await getAdminPasswordStatus();
    if (adminStatus.backend === 'server') {
      if (adminStatus.mode === 'env') {
        throw new Error(
          'The primary admin password is managed by the ADMIN_PASSWORD environment secret.'
        );
      }
      if (adminStatus.mode === 'claimed') {
        throw new Error('Please enter your current password to update the admin password.');
      }
      const snap = await getDoc(doc(db, 'accounts', params.session.accountId));
      const existing = snap.exists() ? (snap.data() as AccountRecord) : null;
      if (existing?.hasPassword && existing.passwordSalt && existing.passwordHash) {
        throw new Error('Please enter your current password to update the admin password.');
      }
      await setupAdminPassword(validPassword);
    }
  }

  return writeAccountPasswordHashToFirestore({
    session: params.session,
    newPassword: validPassword,
  });
}

export async function changeAccountPassword(params: {
  session: AccountSession;
  currentPassword: string;
  newPassword: string;
}): Promise<AccountSession> {
  const validNewPassword = validatePasswordInput(params.newPassword);
  if (isDemoMode) return demoStore.setAccountPassword(params.session);
  const path = `accounts/${params.session.accountId}`;
  const accountRef = doc(db, 'accounts', params.session.accountId);
  let record: AccountRecord | null = null;
  try {
    const snap = await getDoc(accountRef);
    if (!snap.exists()) {
      throw new Error('Account not found.');
    }
    record = snap.data() as AccountRecord;
  } catch (error) {
    if (error instanceof Error && error.message === 'Account not found.') throw error;
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (isPrimaryAdmin(params.session)) {
    const adminStatus = await getAdminPasswordStatus();
    if (adminStatus.backend === 'server') {
      if (adminStatus.mode === 'env') {
        throw new Error(
          'The primary admin password is managed by the ADMIN_PASSWORD environment secret.'
        );
      }
      if (adminStatus.mode === 'claimed') {
        await changeServerAdminPassword({
          currentPassword: params.currentPassword,
          newPassword: validNewPassword,
        });
        return writeAccountPasswordHashToFirestore({
          session: params.session,
          newPassword: validNewPassword,
        });
      }
      // setup_required on server: verify against Firestore if present, then initialize server file
      if (record?.hasPassword && record.passwordSalt && record.passwordHash) {
        const ok = await verifyPasswordHash(
          params.currentPassword,
          record.passwordSalt,
          record.passwordHash
        );
        if (!ok) {
          throw new Error('Current password is incorrect.');
        }
      }
      await setupAdminPassword(validNewPassword);
      return writeAccountPasswordHashToFirestore({
        session: params.session,
        newPassword: validNewPassword,
      });
    }
  }

  if (record?.hasPassword && record.passwordSalt && record.passwordHash) {
    const ok = await verifyPasswordHash(
      params.currentPassword,
      record.passwordSalt,
      record.passwordHash
    );
    if (!ok) {
      throw new Error('Current password is incorrect.');
    }
  }

  return writeAccountPasswordHashToFirestore({
    session: params.session,
    newPassword: validNewPassword,
  });
}

export async function submitPasswordResetRequest(params: {
  email: string;
  name?: string;
  note?: string;
}): Promise<{ alreadyPending: boolean }> {
  if (isDemoMode) return demoStore.submitPasswordResetRequest(params, hashEmail);
  const cleanEmail = clampString(params.email.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Admin password is managed through server settings.');
  }

  const emailHash = await hashEmail(cleanEmail);
  const accountId = sanitizeId(`acct-${emailHash.slice(0, 32)}`);
  const accountRef = doc(db, 'accounts', accountId);
  let accountData: AccountRecord | null = null;

  try {
    const snap = await getDoc(accountRef);
    if (snap.exists()) {
      accountData = snap.data() as AccountRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `accounts/${accountId}`);
  }

  if (!accountData) {
    throw new Error('No account found for that email address.');
  }

  const requestId = sanitizeId(`reset-${accountId}`);
  const requestRef = doc(db, 'passwordResetRequests', requestId);
  const requestPath = `passwordResetRequests/${requestId}`;
  const requesterName =
    clampString(params.name || accountData.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) ||
    accountData.name;
  const note = clampString(params.note || '', VALIDATION_LIMITS.MAX_RESET_NOTE_LEN);

  let existingReq: PasswordResetRequest | null = null;
  try {
    const snap = await getDoc(requestRef);
    if (snap.exists()) {
      existingReq = snap.data() as PasswordResetRequest;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, requestPath);
  }

  if (existingReq?.status === 'pending') {
    return { alreadyPending: true };
  }

  try {
    if (existingReq) {
      await updateDoc(requestRef, {
        requesterName,
        note,
        status: 'pending',
        resolvedByAccountId: '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(requestRef, {
        requestId,
        accountId,
        requesterName,
        note,
        status: 'pending',
        resolvedByAccountId: '',
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingReq ? OperationType.UPDATE : OperationType.CREATE,
      requestPath
    );
  }

  return { alreadyPending: false };
}

export function subscribeToPasswordResetRequests(
  onData: (requests: PasswordResetRequest[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToPasswordResetRequests(onData);
  const path = 'passwordResetRequests';
  const q = query(
    collection(db, 'passwordResetRequests'),
    where('isShared', '==', true),
    where('status', 'in', ['pending', 'approved', 'dismissed'])
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as PasswordResetRequest);
      list.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (b.status === 'pending' && a.status !== 'pending') return 1;
        const aTime = a.updatedAt?.toMillis?.() ?? 0;
        const bTime = b.updatedAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(list);
    },
    (error) => {
      console.error(`Firestore subscription error on ${path}:`, error);
      onError?.(error);
    }
  );
}

export async function approvePasswordResetRequest(params: {
  requestId: string;
  accountId: string;
  adminAccountId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.approvePasswordResetRequest(params);
  const batch = writeBatch(db);
  batch.update(doc(db, 'passwordResetRequests', params.requestId), {
    status: 'approved',
    resolvedByAccountId: params.adminAccountId,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'accounts', params.accountId), {
    passwordResetUnlocked: true,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `passwordResetRequests/${params.requestId}`);
  }
}

export async function dismissPasswordResetRequest(params: {
  requestId: string;
  adminAccountId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.dismissPasswordResetRequest(params);
  const path = `passwordResetRequests/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'passwordResetRequests', params.requestId), {
      status: 'dismissed',
      resolvedByAccountId: params.adminAccountId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertWorkspaceProfile(params: {
  accountId: string;
  name: string;
  department: string;
  hasPassword?: boolean;
}): Promise<void> {
  if (isDemoMode) return demoStore.upsertWorkspaceProfile(params);
  const cleanId = sanitizeId(params.accountId);
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const cleanDept = clampString(params.department, VALIDATION_LIMITS.MAX_DEPARTMENT_LEN);
  if (!cleanId || !cleanName) return;

  const ref = doc(db, 'workspaceProfiles', cleanId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const patch: Record<string, unknown> = {
      name: cleanName,
      department: cleanDept,
      updatedAt: serverTimestamp(),
    };
    if (typeof params.hasPassword === 'boolean') {
      patch.hasPassword = params.hasPassword;
    }
    await updateDoc(ref, patch);
  } else {
    await setDoc(ref, {
      accountId: cleanId,
      name: cleanName,
      department: cleanDept,
      ...(typeof params.hasPassword === 'boolean' ? { hasPassword: params.hasPassword } : {}),
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export function subscribeToWorkspaceProfiles(
  onData: (profiles: WorkspaceProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToWorkspaceProfiles(onData);
  const q = query(
    collection(db, 'workspaceProfiles'),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as WorkspaceProfile);
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      console.error('Firestore subscription error on workspaceProfiles:', error);
      onError?.(error);
    }
  );
}

export async function verifySessionExists(accountId: string): Promise<AccountRecord | null> {
  if (isDemoMode) return demoStore.verifySessionExists(accountId);
  const path = `accounts/${accountId}`;
  try {
    const snap = await getDoc(doc(db, 'accounts', accountId));
    if (!snap.exists()) return null;
    const record = snap.data() as AccountRecord;
    const hasPassword = Boolean(record.hasPassword && record.passwordSalt && record.passwordHash);
    void upsertWorkspaceProfile({
      accountId: record.accountId,
      name: record.name,
      department: record.department || '',
      hasPassword,
    }).catch(() => {});
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateAccountProfile(params: {
  session: AccountSession;
  name: string;
  department: string;
  currentBoardId: string;
}): Promise<AccountSession> {
  if (isDemoMode) return demoStore.updateAccountProfile(params);
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const cleanDept = clampString(params.department, VALIDATION_LIMITS.MAX_DEPARTMENT_LEN);
  if (!cleanName) throw new Error('Name is required.');

  const accountRef = doc(db, 'accounts', params.session.accountId);
  try {
    await updateDoc(accountRef, {
      name: cleanName,
      department: cleanDept,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accounts/${params.session.accountId}`);
  }

  const memberId = sanitizeId(`member-${params.session.accountId}`);
  const memberRef = doc(db, 'boards', params.currentBoardId, 'members', memberId);
  try {
    const snap = await getDoc(memberRef);
    if (snap.exists()) {
      await updateDoc(memberRef, {
        name: cleanName,
        role: cleanDept || 'Teammate',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `boards/${params.currentBoardId}/members/${memberId}`);
  }

  const updated: AccountSession = {
    ...params.session,
    name: cleanName,
    department: cleanDept,
  };
  saveStoredSession(updated);
  await upsertWorkspaceProfile({
    accountId: updated.accountId,
    name: cleanName,
    department: cleanDept,
    hasPassword: updated.hasPassword,
  }).catch(() => {});
  return updated;
}

export async function deleteAccountAndAllData(params: {
  accountId: string;
  currentBoardId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.deleteAccountAndAllData(params);
  const accountPath = `accounts/${params.accountId}`;
  let joinedBoardIds: string[] = [];

  try {
    const snap = await getDoc(doc(db, 'accounts', params.accountId));
    if (snap.exists()) {
      const data = snap.data() as AccountRecord;
      joinedBoardIds = Array.isArray(data.joinedBoardIds) ? data.joinedBoardIds : [];
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, accountPath);
  }

  const boardIdsToClean = Array.from(new Set([params.currentBoardId, ...joinedBoardIds]));

  for (const bId of boardIdsToClean) {
    const membersPath = `boards/${bId}/members`;
    const entriesPath = `boards/${bId}/entries`;

    let memberDocs: Array<{ id: string; linkedAccountId?: string }> = [];
    let entryDocs: Array<{ id: string; memberId?: string; submittedByAccountId?: string }> = [];

    try {
      const [mSnap, eSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'boards', bId, 'members'),
            where('boardId', '==', bId),
            where('isShared', '==', true)
          )
        ),
        getDocs(
          query(
            collection(db, 'boards', bId, 'entries'),
            where('boardId', '==', bId),
            where('isShared', '==', true)
          )
        ),
      ]);
      memberDocs = mSnap.docs.map((d) => ({
        id: d.id,
        linkedAccountId: (d.data() as BoardMember).linkedAccountId,
      }));
      entryDocs = eSnap.docs.map((d) => ({
        id: d.id,
        memberId: (d.data() as ScoreEntry).memberId,
        submittedByAccountId: (d.data() as ScoreEntry).submittedByAccountId,
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `${membersPath} / ${entriesPath}`);
    }

    const myMemberIds = new Set(
      memberDocs
        .filter(
          (m) =>
            m.linkedAccountId === params.accountId ||
            m.id === sanitizeId(`member-${params.accountId}`)
        )
        .map((m) => m.id)
    );

    const refsToDelete = [
      ...entryDocs
        .filter(
          (e) =>
            (e.memberId && myMemberIds.has(e.memberId)) ||
            e.submittedByAccountId === params.accountId
        )
        .map((e) => doc(db, 'boards', bId, 'entries', e.id)),
      ...Array.from(myMemberIds).map((mId) => doc(db, 'boards', bId, 'members', mId)),
    ];

    // Commit deletions in batches of 400
    for (let i = 0; i < refsToDelete.length; i += 400) {
      const slice = refsToDelete.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const ref of slice) {
        batch.delete(ref);
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, entriesPath);
      }
    }

    await deleteCarryForwardColumnsForAccount({
      boardId: bId,
      accountId: params.accountId,
    }).catch(() => {});
  }

  try {
    await deleteDoc(doc(db, 'workspaceProfiles', params.accountId));
  } catch {
    // Non-critical if directory record did not exist yet
  }

  try {
    await deleteDoc(doc(db, 'accounts', params.accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, accountPath);
  }

  saveStoredSession(null);
}

const STARTER_METRICS = ALL_STARTER_METRICS.map((item) => ({
  id: item.id,
  name: item.name,
  defaultPoints: item.points,
  multiplier: 1,
  description: item.description,
}));

export async function ensureBoardInitialized(
  rawBoardId: string,
  actorAccountId: string,
  actorName: string
): Promise<string> {
  if (isDemoMode) return demoStore.ensureBoardInitialized(rawBoardId, actorAccountId, actorName);
  const boardId = sanitizeId(rawBoardId);
  const boardRef = doc(db, 'boards', boardId);
  const boardPath = `boards/${boardId}`;

  let exists = false;
  try {
    const snap = await getDoc(boardRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, boardPath);
  }

  if (!exists) {
    const cleanOwnerName =
      clampString(actorName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'RK HR Management';
    const boardTitle = boardId === 'team-main' ? 'RK HR Team Scoreboard' : `Board ${boardId}`;

    try {
      await setDoc(boardRef, {
        id: boardId,
        name: boardTitle,
        description:
          'Building high-performing teams together — transparent monthly milestones, daily updates, and shared ownership.',
        scoringNotes:
          'Stages: Interview (10), Offer (15), Joined (30). Source Bonus: Naukri (30), Shine (50), LinkedIn (70). Google Review (5). Multiply by candidate count.',
        scoringPolicy: 'cumulative',
        dailyTarget: VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
        ownerId: sanitizeId(actorAccountId || 'system-workspace'),
        ownerName: cleanOwnerName,
        isShared: true,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, boardPath);
    }

    try {
      const batch = writeBatch(db);
      for (const m of STARTER_METRICS) {
        const mRef = doc(db, 'boards', boardId, 'metrics', m.id);
        batch.set(mRef, {
          boardId,
          name: m.name,
          defaultPoints: m.defaultPoints,
          multiplier: m.multiplier,
          description: m.description,
          isShared: true,
          createdByAccountId: sanitizeId(actorAccountId || 'system-workspace'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}/metrics`);
    }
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
  if (isDemoMode) return demoStore.createNewBoard(params);
  const boardId = generateId('board');
  const boardRef = doc(db, 'boards', boardId);
  const cleanName =
    clampString(params.name, VALIDATION_LIMITS.MAX_BOARD_NAME_LEN) || 'New Team Board';
  const cleanDesc = clampString(params.description, VALIDATION_LIMITS.MAX_BOARD_DESC_LEN);
  const cleanOwner =
    clampString(params.userName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Team Member';

  try {
    await setDoc(boardRef, {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `boards/${boardId}`);
  }

  try {
    const batch = writeBatch(db);
    for (const m of STARTER_METRICS) {
      const mRef = doc(db, 'boards', boardId, 'metrics', m.id);
      batch.set(mRef, {
        boardId,
        name: m.name,
        defaultPoints: m.defaultPoints,
        multiplier: m.multiplier,
        description: m.description,
        isShared: true,
        createdByAccountId: params.accountId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const memberId = sanitizeId(`member-${params.accountId}`);
    batch.set(doc(db, 'boards', boardId, 'members', memberId), {
      boardId,
      name: cleanOwner,
      role: clampString(params.userDepartment || 'Board Owner', VALIDATION_LIMITS.MAX_ROLE_LEN),
      avatarColor: pickMemberColor(cleanOwner),
      addedByAccountId: params.accountId,
      linkedAccountId: params.accountId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}/metrics`);
  }

  // Track board in account joinedBoardIds
  try {
    const accSnap = await getDoc(doc(db, 'accounts', params.accountId));
    if (accSnap.exists()) {
      const existingJoined = (accSnap.data() as AccountRecord).joinedBoardIds || [];
      if (!existingJoined.includes(boardId)) {
        await updateDoc(doc(db, 'accounts', params.accountId), {
          joinedBoardIds: [boardId, ...existingJoined].slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-critical if account doc update fails
  }

  return boardId;
}

export function subscribeToBoard(
  boardId: string,
  onData: (board: ScoreBoard | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToBoard(boardId, onData);
  const path = `boards/${boardId}`;
  return onSnapshot(
    doc(db, 'boards', boardId),
    (snap) => {
      if (snap.exists()) {
        onData({ ...(snap.data() as Omit<ScoreBoard, 'id'>), id: snap.id });
      } else {
        onData(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToSharedBoards(
  onData: (boards: ScoreBoard[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToSharedBoards(onData);
  const path = 'boards';
  const q = query(collection(db, 'boards'), where('isShared', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Omit<ScoreBoard, 'id'>), id: d.id }));
      list.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToMetrics(
  boardId: string,
  onData: (metrics: BoardMetric[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToMetrics(boardId, onData);
  const path = `boards/${boardId}/metrics`;
  const q = query(
    collection(db, 'boards', boardId, 'metrics'),
    where('boardId', '==', boardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as Omit<BoardMetric, 'id'>), id: d.id }))
        .filter((m) => !isRetiredMetric(m));
      list.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToMembers(
  boardId: string,
  onData: (members: BoardMember[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToMembers(boardId, onData);
  const path = `boards/${boardId}/members`;
  const q = query(
    collection(db, 'boards', boardId, 'members'),
    where('boardId', '==', boardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Omit<BoardMember, 'id'>), id: d.id }));
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToEntries(
  boardId: string,
  onData: (entries: ScoreEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToEntries(boardId, onData);
  const path = `boards/${boardId}/entries`;
  const q = query(
    collection(db, 'boards', boardId, 'entries'),
    where('boardId', '==', boardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Omit<ScoreEntry, 'id'>), id: d.id }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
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
  if (isDemoMode) return demoStore.addBoardMember(params);
  let resolvedLinkedAccountId = params.linkedAccountId || '';
  let resolvedName = clampString(params.name, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  let resolvedRole = clampString(params.role, VALIDATION_LIMITS.MAX_ROLE_LEN);

  if (params.email && params.email.trim()) {
    const cleanEmail = clampString(params.email.toLowerCase(), VALIDATION_LIMITS.MAX_EMAIL_LEN);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    const emailHash = await hashEmail(cleanEmail);
    const candidateAccountId = sanitizeId(`acct-${emailHash.slice(0, 32)}`);
    try {
      const acctSnap = await getDoc(doc(db, 'accounts', candidateAccountId));
      if (!acctSnap.exists()) {
        throw new Error(
          'No signed-in account found for that email. Ask them to sign in once, or leave email blank to add manually.'
        );
      }
      const acct = acctSnap.data() as AccountRecord;
      resolvedLinkedAccountId = candidateAccountId;
      if (!resolvedName) {
        resolvedName = clampString(acct.name || '', VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
      }
      if (!resolvedRole) {
        resolvedRole = clampString(acct.department || 'Teammate', VALIDATION_LIMITS.MAX_ROLE_LEN);
      }
      await upsertWorkspaceProfile({
        accountId: candidateAccountId,
        name: resolvedName || acct.name,
        department: acct.department || '',
        hasPassword: Boolean(acct.hasPassword && acct.passwordSalt && acct.passwordHash),
      }).catch(() => {});
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.startsWith('No signed-in account') || error.message.startsWith('Please enter'))
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.GET, `accounts/${candidateAccountId}`);
    }
  }

  const memberId = resolvedLinkedAccountId
    ? sanitizeId(`member-${resolvedLinkedAccountId}`)
    : generateId('member');
  const avatarColor = params.avatarColor || pickMemberColor(resolvedName);

  if (!resolvedName) {
    throw new Error('Member name is required.');
  }

  const memberRef = doc(db, 'boards', params.boardId, 'members', memberId);
  const path = `boards/${params.boardId}/members/${memberId}`;

  if (resolvedLinkedAccountId) {
    try {
      const existingSnap = await getDoc(memberRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Omit<BoardMember, 'id'>;
        await updateDoc(memberRef, {
          name: resolvedName,
          role: resolvedRole || existingData.role || 'Teammate',
          linkedAccountId: resolvedLinkedAccountId,
          updatedAt: serverTimestamp(),
        });
        return {
          ...existingData,
          id: memberId,
          name: resolvedName,
          role: resolvedRole || existingData.role || 'Teammate',
          linkedAccountId: resolvedLinkedAccountId,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const payload = {
    boardId: params.boardId,
    name: resolvedName,
    role: resolvedRole,
    avatarColor,
    addedByAccountId: params.addedByAccountId,
    linkedAccountId: resolvedLinkedAccountId,
    isShared: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(memberRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: memberId,
    boardId: params.boardId,
    name: resolvedName,
    role: resolvedRole,
    avatarColor,
    addedByAccountId: params.addedByAccountId,
    linkedAccountId: resolvedLinkedAccountId,
    isShared: true,
    createdAt: null as unknown as BoardMember['createdAt'],
    updatedAt: null as unknown as BoardMember['updatedAt'],
  };
}

export async function deleteBoardMember(boardId: string, memberId: string): Promise<void> {
  if (isDemoMode) return demoStore.deleteBoardMember(boardId, memberId);
  const entriesPath = `boards/${boardId}/entries`;
  let entryIdsToDelete: string[] = [];
  let linkedAccountId = memberId.startsWith('member-acct-')
    ? memberId.slice('member-'.length)
    : '';

  try {
    const mSnap = await getDoc(doc(db, 'boards', boardId, 'members', memberId));
    if (mSnap.exists()) {
      const mData = { ...(mSnap.data() as Omit<BoardMember, 'id'>), id: mSnap.id };
      linkedAccountId = getBoardMemberAccountId(mData) || linkedAccountId;
    }
  } catch {
    // Proceed with deletion even if pre-read fails
  }

  try {
    const eSnap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'entries'),
        where('boardId', '==', boardId),
        where('isShared', '==', true)
      )
    );
    entryIdsToDelete = eSnap.docs
      .filter((d) => (d.data() as ScoreEntry).memberId === memberId)
      .map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, entriesPath);
  }

  const refsToDelete = [
    doc(db, 'boards', boardId, 'members', memberId),
    ...entryIdsToDelete.map((eId) => doc(db, 'boards', boardId, 'entries', eId)),
  ];

  for (let i = 0; i < refsToDelete.length; i += 400) {
    const slice = refsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const ref of slice) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `boards/${boardId}/members/${memberId}`);
    }
  }

  if (linkedAccountId) {
    await deleteCarryForwardColumnsForAccount({
      boardId,
      accountId: linkedAccountId,
    }).catch(() => {});
  }
}

export async function setMemberAdminStatus(params: {
  boardId: string;
  memberId: string;
  isAdmin: boolean;
  linkedAccountId?: string;
  adminPermissions?: AdminPermissions;
}): Promise<void> {
  if (isDemoMode) return demoStore.setMemberAdminStatus(params);
  const path = `boards/${params.boardId}/members/${params.memberId}`;
  const cleanPerms = params.adminPermissions
    ? {
        carryForward: Boolean(params.adminPermissions.carryForward),
        leaderboardScoring: Boolean(params.adminPermissions.leaderboardScoring),
        insights: Boolean(params.adminPermissions.insights),
        teamManagement: Boolean(params.adminPermissions.teamManagement),
        rulesAndSettings: Boolean(params.adminPermissions.rulesAndSettings),
        deleteEntries: Boolean(params.adminPermissions.deleteEntries),
      }
    : undefined;
  const payload: Record<string, unknown> = params.isAdmin
    ? cleanPerms
      ? { isAdmin: true, adminPermissions: cleanPerms, updatedAt: serverTimestamp() }
      : { isAdmin: true, updatedAt: serverTimestamp() }
    : { isAdmin: false, adminPermissions: deleteField(), updatedAt: serverTimestamp() };
  try {
    await updateDoc(doc(db, 'boards', params.boardId, 'members', params.memberId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const accountId =
    params.linkedAccountId ||
    (params.memberId.startsWith('member-acct-') ? params.memberId.slice('member-'.length) : '');
  if (accountId) {
    try {
      const pRef = doc(db, 'workspaceProfiles', accountId);
      const pSnap = await getDoc(pRef);
      if (pSnap.exists()) {
        await updateDoc(pRef, payload);
      }
    } catch {
      // Non-critical if directory record isn't present yet
    }
  }
}

export async function setWorkspaceProfileAdminStatus(params: {
  boardId: string;
  accountId: string;
  isAdmin: boolean;
  adminPermissions?: AdminPermissions;
}): Promise<void> {
  if (isDemoMode) return demoStore.setWorkspaceProfileAdminStatus(params);
  const cleanId = sanitizeId(params.accountId);
  const path = `workspaceProfiles/${cleanId}`;
  const cleanPerms = params.adminPermissions
    ? {
        carryForward: Boolean(params.adminPermissions.carryForward),
        leaderboardScoring: Boolean(params.adminPermissions.leaderboardScoring),
        insights: Boolean(params.adminPermissions.insights),
        teamManagement: Boolean(params.adminPermissions.teamManagement),
        rulesAndSettings: Boolean(params.adminPermissions.rulesAndSettings),
        deleteEntries: Boolean(params.adminPermissions.deleteEntries),
      }
    : undefined;
  const payload: Record<string, unknown> = params.isAdmin
    ? cleanPerms
      ? { isAdmin: true, adminPermissions: cleanPerms, updatedAt: serverTimestamp() }
      : { isAdmin: true, updatedAt: serverTimestamp() }
    : { isAdmin: false, adminPermissions: deleteField(), updatedAt: serverTimestamp() };
  try {
    await updateDoc(doc(db, 'workspaceProfiles', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const memberId = sanitizeId(`member-${cleanId}`);
  try {
    const mRef = doc(db, 'boards', params.boardId, 'members', memberId);
    const mSnap = await getDoc(mRef);
    if (mSnap.exists()) {
      await updateDoc(mRef, payload);
    }
  } catch {
    // Member may intentionally be off this board
  }
}

export async function removeWorkspaceAccount(params: {
  accountId: string;
  currentBoardId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.removeWorkspaceAccount(params);
  const cleanId = sanitizeId(params.accountId);
  if (!cleanId) return;

  const accountPath = `accounts/${cleanId}`;
  let joinedBoardIds: string[] = [];

  try {
    const snap = await getDoc(doc(db, 'accounts', cleanId));
    if (snap.exists()) {
      const data = snap.data() as AccountRecord;
      joinedBoardIds = Array.isArray(data.joinedBoardIds) ? data.joinedBoardIds : [];
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, accountPath);
  }

  const boardIdsToClean = Array.from(new Set([params.currentBoardId, ...joinedBoardIds]));
  for (const bId of boardIdsToClean) {
    const memberId = sanitizeId(`member-${cleanId}`);
    try {
      const mSnap = await getDoc(doc(db, 'boards', bId, 'members', memberId));
      if (mSnap.exists()) {
        await deleteBoardMember(bId, memberId);
      }
    } catch {
      // Skip if board no longer exists
    }
    await deleteCarryForwardColumnsForAccount({
      boardId: bId,
      accountId: cleanId,
    }).catch(() => {});
  }

  try {
    await deleteDoc(doc(db, 'workspaceProfiles', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaceProfiles/${cleanId}`);
  }

  try {
    await deleteDoc(doc(db, 'accounts', cleanId));
  } catch {
    // Account doc may already be removed
  }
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
  if (isDemoMode) return demoStore.logScoreEntry(params);
  const entryId = generateId('score');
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

  const path = `boards/${params.boardId}/entries/${entryId}`;
  try {
    await setDoc(doc(db, 'boards', params.boardId, 'entries', entryId), {
      boardId: params.boardId,
      memberId: params.memberId,
      memberName:
        clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Member',
      metricId: sanitizeId(params.metricId),
      metricName:
        clampString(params.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
      basePoints,
      multiplier,
      totalPoints,
      note: clampString(params.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
      submittedByAccountId: params.submittedByAccountId,
      submittedByName:
        clampString(params.submittedByName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Teammate',
      lastEditedByAccountId: params.submittedByAccountId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
  if (isDemoMode) return demoStore.logScoreBatch(params);
  if (params.items.length === 0) return;

  const cleanMemberName =
    clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Member';
  const cleanSubmittedBy =
    clampString(params.submittedByName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Teammate';

  const batch = writeBatch(db);
  for (const item of params.items) {
    const entryId = generateId('score');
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

    batch.set(doc(db, 'boards', params.boardId, 'entries', entryId), {
      boardId: params.boardId,
      memberId: params.memberId,
      memberName: cleanMemberName,
      metricId: sanitizeId(item.metricId),
      metricName:
        clampString(item.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
      basePoints,
      multiplier,
      totalPoints,
      note: clampString(item.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
      submittedByAccountId: params.submittedByAccountId,
      submittedByName: cleanSubmittedBy,
      lastEditedByAccountId: params.submittedByAccountId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const path = `boards/${params.boardId}/entries`;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
  if (isDemoMode) return demoStore.updateScoreEntry(params);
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

  const path = `boards/${params.boardId}/entries/${params.entryId}`;
  try {
    await updateDoc(doc(db, 'boards', params.boardId, 'entries', params.entryId), {
      metricId: sanitizeId(params.metricId),
      metricName:
        clampString(params.metricName, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN) || 'Score',
      basePoints,
      multiplier,
      totalPoints,
      note: clampString(params.note, VALIDATION_LIMITS.MAX_NOTE_LEN),
      lastEditedByAccountId: params.editedByAccountId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScoreEntry(boardId: string, entryId: string): Promise<void> {
  if (isDemoMode) return demoStore.deleteScoreEntry(boardId, entryId);
  const path = `boards/${boardId}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
  if (isDemoMode) return demoStore.addBoardMetric(params);
  const metricId = generateId('metric');
  const cleanName = clampString(params.name, VALIDATION_LIMITS.MAX_METRIC_NAME_LEN);
  if (!cleanName) throw new Error('Rule name is required.');

  const safeDefaultPoints = clampNumber(
    params.defaultPoints,
    VALIDATION_LIMITS.MIN_BASE_POINTS,
    VALIDATION_LIMITS.MAX_BASE_POINTS
  );
  const safeMultiplier = clampNumber(
    params.multiplier,
    VALIDATION_LIMITS.MIN_MULTIPLIER,
    VALIDATION_LIMITS.MAX_MULTIPLIER
  );
  const safeDescription = clampString(params.description, VALIDATION_LIMITS.MAX_METRIC_DESC_LEN);

  const path = `boards/${params.boardId}/metrics/${metricId}`;
  try {
    await setDoc(doc(db, 'boards', params.boardId, 'metrics', metricId), {
      boardId: params.boardId,
      name: cleanName,
      defaultPoints: safeDefaultPoints,
      multiplier: safeMultiplier,
      description: safeDescription,
      isShared: true,
      createdByAccountId: params.createdByAccountId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: metricId,
    boardId: params.boardId,
    name: cleanName,
    defaultPoints: safeDefaultPoints,
    multiplier: safeMultiplier,
    description: safeDescription,
    isShared: true,
    createdByAccountId: params.createdByAccountId,
    createdAt: null as unknown as BoardMetric['createdAt'],
    updatedAt: null as unknown as BoardMetric['updatedAt'],
  };
}

export async function updateBoardMetric(params: {
  boardId: string;
  metricId: string;
  name: string;
  defaultPoints: number;
  multiplier: number;
  description: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.updateBoardMetric(params);
  const path = `boards/${params.boardId}/metrics/${params.metricId}`;
  try {
    await updateDoc(doc(db, 'boards', params.boardId, 'metrics', params.metricId), {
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
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBoardMetric(boardId: string, metricId: string): Promise<void> {
  if (isDemoMode) return demoStore.deleteBoardMetric(boardId, metricId);
  const path = `boards/${boardId}/metrics/${metricId}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'metrics', metricId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function applyRecruitmentStagePresets(params: {
  boardId: string;
  existingMetrics: BoardMetric[];
  actorAccountId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.applyRecruitmentStagePresets(params);
  const path = `boards/${params.boardId}/metrics`;
  try {
    const batch = writeBatch(db);
    const existingById = new Map(params.existingMetrics.map((m) => [m.id, m]));
    for (const m of STARTER_METRICS) {
      const existingByName = params.existingMetrics.find(
        (ex) => ex.id === m.id || ex.name.trim().toLowerCase() === m.name.trim().toLowerCase()
      );
      const targetId = existingByName ? existingByName.id : m.id;
      const existsAlready = existingById.has(targetId) || Boolean(existingByName);
      if (existsAlready) {
        batch.update(doc(db, 'boards', params.boardId, 'metrics', targetId), {
          name: m.name,
          defaultPoints: m.defaultPoints,
          multiplier: m.multiplier,
          description: m.description,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'boards', params.boardId, 'metrics', targetId), {
          boardId: params.boardId,
          name: m.name,
          defaultPoints: m.defaultPoints,
          multiplier: m.multiplier,
          description: m.description,
          isShared: true,
          createdByAccountId: sanitizeId(params.actorAccountId || 'system-workspace'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBoardDetails(params: {
  boardId: string;
  name: string;
  description: string;
  scoringNotes: string;
  scoringPolicy?: ScoringPolicy;
  dailyTarget?: number;
}): Promise<void> {
  if (isDemoMode) return demoStore.updateBoardDetails(params);
  const path = `boards/${params.boardId}`;
  const updates: Record<string, unknown> = {
    name: clampString(params.name, VALIDATION_LIMITS.MAX_BOARD_NAME_LEN) || 'RK HR Team Scoreboard',
    description: clampString(params.description, VALIDATION_LIMITS.MAX_BOARD_DESC_LEN),
    scoringNotes: clampString(params.scoringNotes, VALIDATION_LIMITS.MAX_SCORING_NOTES_LEN),
    updatedAt: serverTimestamp(),
  };
  if (params.scoringPolicy) {
    updates.scoringPolicy = params.scoringPolicy;
  }
  if (typeof params.dailyTarget === 'number' && Number.isFinite(params.dailyTarget)) {
    updates.dailyTarget = Math.round(
      clampNumber(
        params.dailyTarget,
        VALIDATION_LIMITS.MIN_DAILY_TARGET,
        VALIDATION_LIMITS.MAX_DAILY_TARGET
      )
    );
  }
  try {
    await updateDoc(doc(db, 'boards', params.boardId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBoard(rawBoardId: string): Promise<void> {
  if (isDemoMode) return demoStore.deleteBoard(rawBoardId);
  const boardId = sanitizeId(rawBoardId);
  const subcollections: Array<
    | 'entries'
    | 'members'
    | 'metrics'
    | 'carryForwardSettings'
    | 'carryForwardMembers'
    | 'carryForwardEntries'
    | 'carryForwardAlerts'
    | 'carryForwardHolidays'
  > = [
    'entries',
    'members',
    'metrics',
    'carryForwardSettings',
    'carryForwardMembers',
    'carryForwardEntries',
    'carryForwardAlerts',
    'carryForwardHolidays',
  ];

  const docRefsToDelete = [];
  for (const sub of subcollections) {
    const path = `boards/${boardId}/${sub}`;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'boards', boardId, sub),
          where('boardId', '==', boardId),
          where('isShared', '==', true)
        )
      );
      for (const d of snap.docs) {
        docRefsToDelete.push(doc(db, 'boards', boardId, sub, d.id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  for (let i = 0; i < docRefsToDelete.length; i += 400) {
    const slice = docRefsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const ref of slice) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `boards/${boardId}`);
    }
  }

  try {
    await deleteDoc(doc(db, 'boards', boardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `boards/${boardId}`);
  }
}

// ---------------------------------------------------------------------------
// Carry Forward Sheet (CV Tracker, Schedules, Leave Check-In & Admin Alerts)
// ---------------------------------------------------------------------------

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const seedInFlightByBoard = new Map<string, Promise<void>>();

export function isValidDateKeyString(val: string): boolean {
  return DATE_KEY_PATTERN.test(val.trim());
}

export function buildCarryForwardEntryId(dateKey: string, columnId: string): string {
  return sanitizeId(`${dateKey}__${sanitizeId(columnId)}`);
}

function sanitizeTempHalfDayRanges(ranges: TempHalfDayRange[]): TempHalfDayRange[] {
  const cleaned: TempHalfDayRange[] = [];
  for (const r of ranges) {
    const startDate = r.startDate.trim();
    const endDate = r.endDate.trim();
    if (!isValidDateKeyString(startDate) || !isValidDateKeyString(endDate)) {
      continue;
    }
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

export function subscribeToCarryForwardSettings(
  boardId: string,
  onData: (settings: CarryForwardSettings | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToCarryForwardSettings(boardId, onData);
  const cleanBoardId = sanitizeId(boardId);
  const path = `boards/${cleanBoardId}/carryForwardSettings/default`;
  return onSnapshot(
    doc(db, 'boards', cleanBoardId, 'carryForwardSettings', 'default'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as CarryForwardSettings);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToCarryForwardMembers(
  boardId: string,
  onData: (members: CarryForwardMember[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToCarryForwardMembers(boardId, onData);
  const cleanBoardId = sanitizeId(boardId);
  const path = `boards/${cleanBoardId}/carryForwardMembers`;
  const q = query(
    collection(db, 'boards', cleanBoardId, 'carryForwardMembers'),
    where('boardId', '==', cleanBoardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as CarryForwardMember),
        columnId: d.id,
      }));
      list.sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.displayName.localeCompare(b.displayName);
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToCarryForwardEntries(
  boardId: string,
  onData: (entries: CarryForwardEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToCarryForwardEntries(boardId, onData);
  const cleanBoardId = sanitizeId(boardId);
  const path = `boards/${cleanBoardId}/carryForwardEntries`;
  const q = query(
    collection(db, 'boards', cleanBoardId, 'carryForwardEntries'),
    where('boardId', '==', cleanBoardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as CarryForwardEntry),
        entryId: d.id,
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToCarryForwardAlerts(
  boardId: string,
  onData: (alerts: CarryForwardAlert[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToCarryForwardAlerts(boardId, onData);
  const cleanBoardId = sanitizeId(boardId);
  const path = `boards/${cleanBoardId}/carryForwardAlerts`;
  const q = query(
    collection(db, 'boards', cleanBoardId, 'carryForwardAlerts'),
    where('boardId', '==', cleanBoardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as CarryForwardAlert),
        alertId: d.id,
      }));
      list.sort((a, b) => {
        const diff = (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
        if (diff !== 0) return diff;
        return b.dateKey.localeCompare(a.dateKey);
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

/**
 * Self-links an unlinked preloaded Carry Forward column when a teammate signs in,
 * OR automatically creates a new default Full-Day column for brand-new teammates
 * (e.g. Gopal or future hires), skipping the primary admin account.
 */
export async function autoLinkCarryForwardColumnForAccount(params: {
  boardId: string;
  accountId: string;
  displayName: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.autoLinkCarryForwardColumnForAccount(params);
  const boardId = sanitizeId(params.boardId);
  const accountId = sanitizeId(params.accountId);
  const cleanName = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  const norm = normalizeNameKey(cleanName);
  const firstWord = norm.split(' ')[0] || '';
  if (!norm || accountId === ADMIN_ACCOUNT_ID) return;

  const snap = await getDocs(
    query(
      collection(db, 'boards', boardId, 'carryForwardMembers'),
      where('boardId', '==', boardId),
      where('isShared', '==', true)
    )
  );

  let maxOrder = 0;
  for (const d of snap.docs) {
    const col = d.data() as CarryForwardMember;
    if (typeof col.sortOrder === 'number' && col.sortOrder > maxOrder) {
      maxOrder = col.sortOrder;
    }
    if (col.linkedAccountId === accountId) {
      // Already has a linked column
      return;
    }
  }

  // Try linking an existing unlinked preloaded column first
  for (const d of snap.docs) {
    const col = d.data() as CarryForwardMember;
    if (col.linkedAccountId) continue;
    const colKey = normalizeNameKey(col.matchKey || col.displayName);
    if (colKey && (colKey === norm || colKey === firstWord)) {
      await updateDoc(doc(db, 'boards', boardId, 'carryForwardMembers', d.id), {
        linkedAccountId: accountId,
        updatedByAccountId: accountId,
        updatedAt: serverTimestamp(),
      });
      return;
    }
  }

  // Check if this account has workspace-level admin flag before auto-creating
  const profileSnap = await getDoc(doc(db, 'workspaceProfiles', accountId)).catch(() => null);
  if (profileSnap?.exists() && profileSnap.data()?.isAdmin === true) {
    return;
  }

  // Brand-new teammate: auto-create their own column starting today
  const columnId = sanitizeId(`cf-${accountId}`);
  const matchKey = clampString(norm || cleanName.toLowerCase(), VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  await setDoc(doc(db, 'boards', boardId, 'carryForwardMembers', columnId), {
    columnId,
    boardId,
    displayName: cleanName,
    matchKey,
    linkedAccountId: accountId,
    sortOrder: Math.min(1000, maxOrder + 1),
    trackingStartDate: toLocalDateKey(new Date()),
    scheduleMode: 'full',
    customDailyTarget: -1,
    tempHalfDayRanges: [],
    updatedByAccountId: accountId,
    isShared: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Admin-triggered or owner-triggered sync to link unlinked columns against known workspace accounts.
 */
export async function syncCarryForwardAccountLinks(params: {
  boardId: string;
  members: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  actorAccountId: string;
  isAdmin: boolean;
}): Promise<void> {
  if (isDemoMode) return demoStore.syncCarryForwardAccountLinks(params);
  const boardId = sanitizeId(params.boardId);
  const actorId = sanitizeId(params.actorAccountId);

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

    const path = `boards/${boardId}/carryForwardMembers/${col.columnId}`;
    try {
      await updateDoc(doc(db, 'boards', boardId, 'carryForwardMembers', col.columnId), {
        linkedAccountId: sanitizeId(matched),
        updatedByAccountId: actorId,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

/**
 * Safe one-time seeder for December 2026 Excel sheet.
 * Ordering guarantee:
 *   1. Commit carryForwardMembers FIRST (so Firestore exists() checks pass on entries)
 *   2. Commit carryForwardEntries in chunks of <= 200
 *   3. Write/update carryForwardSettings.seededDec2026 = true LAST
 * Uses an in-flight Map lock per board to prevent overlapping writes.
 */
export async function seedDecember2026CarryForwardSheet(params: {
  boardId: string;
  adminAccountId: string;
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
}): Promise<void> {
  if (isDemoMode) return demoStore.seedDecember2026CarryForwardSheet(params);
  const boardId = sanitizeId(params.boardId);
  const existingPromise = seedInFlightByBoard.get(boardId);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const adminId = sanitizeId(params.adminAccountId);
    const settingsRef = doc(db, 'boards', boardId, 'carryForwardSettings', 'default');
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists() && settingsSnap.data()?.seededDec2026 === true) {
      return;
    }

    // 1. Ensure all 9 recruiter columns exist FIRST
    const existingColsSnap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'carryForwardMembers'),
        where('boardId', '==', boardId),
        where('isShared', '==', true)
      )
    );
    const existingColIds = new Set(existingColsSnap.docs.map((d) => d.id));
    const missingCols = DEC_2026_SEED_COLUMNS.filter((c) => !existingColIds.has(c.columnId));

    if (missingCols.length > 0) {
      const memberBatch = writeBatch(db);
      for (const col of missingCols) {
        const linked = findMatchingAccountIdForColumn({
          matchKey: col.matchKey,
          displayName: col.displayName,
          workspaceProfiles: [],
          boardMembers: params.boardMembers,
        });
        memberBatch.set(doc(db, 'boards', boardId, 'carryForwardMembers', col.columnId), {
          columnId: col.columnId,
          boardId,
          displayName: col.displayName,
          matchKey: col.matchKey,
          linkedAccountId: linked ? sanitizeId(linked) : '',
          sortOrder: col.sortOrder,
          trackingStartDate: DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
          scheduleMode: col.scheduleMode,
          customDailyTarget: -1,
          tempHalfDayRanges: [],
          updatedByAccountId: adminId,
          isShared: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await memberBatch.commit();
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `boards/${boardId}/carryForwardMembers`
        );
      }
    }

    // 2. Write missing entries in chunked batches (<= 200 per batch)
    const existingEntriesSnap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'carryForwardEntries'),
        where('boardId', '==', boardId),
        where('isShared', '==', true)
      )
    );
    const existingEntryIds = new Set(existingEntriesSnap.docs.map((d) => d.id));

    const entryWrites: Array<{ entryId: string; payload: Record<string, unknown> }> = [];
    for (const row of DEC_2026_SEED_ROWS) {
      for (const col of DEC_2026_SEED_COLUMNS) {
        const rawVal = row.cells[col.columnId];
        if (rawVal === null || rawVal === undefined) continue;

        const entryId = buildCarryForwardEntryId(row.dateKey, col.columnId);
        if (existingEntryIds.has(entryId)) continue;

        let status: CarryForwardEntryStatus = 'logged';
        let dayMode: CarryForwardDayMode = 'auto';
        let doneCount = 0;
        let targetOverride = -1;
        let highlighted = false;

        if (rawVal === 'L') {
          status = 'leave';
        } else if (typeof rawVal === 'number') {
          status = 'logged';
          doneCount = Math.max(0, Math.round(rawVal));
        } else {
          const spec = rawVal as DecSeedCellSpec;
          status = spec.leave ? 'leave' : 'logged';
          dayMode = spec.dayMode || 'auto';
          doneCount = spec.leave ? 0 : Math.max(0, Math.round(spec.done ?? 0));
          targetOverride =
            typeof spec.targetOverride === 'number' && spec.targetOverride >= 0
              ? Math.round(spec.targetOverride)
              : -1;
          highlighted = Boolean(spec.highlighted);
        }

        entryWrites.push({
          entryId,
          payload: {
            entryId,
            boardId,
            dateKey: row.dateKey,
            columnId: col.columnId,
            status,
            dayMode,
            doneCount,
            targetOverride,
            highlighted,
            source: 'seed' as CarryForwardEntrySource,
            note: '',
            updatedByAccountId: adminId,
            isShared: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }
    }

    for (let i = 0; i < entryWrites.length; i += 200) {
      const chunk = entryWrites.slice(i, i + 200);
      const entryBatch = writeBatch(db);
      for (const item of chunk) {
        entryBatch.set(
          doc(db, 'boards', boardId, 'carryForwardEntries', item.entryId),
          item.payload
        );
      }
      try {
        await entryBatch.commit();
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `boards/${boardId}/carryForwardEntries`
        );
      }
    }

    // 3. Persist seededDec2026: true LAST
    const settingsPath = `boards/${boardId}/carryForwardSettings/default`;
    try {
      if (settingsSnap.exists()) {
        await updateDoc(settingsRef, {
          seededDec2026: true,
          updatedByAccountId: adminId,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(settingsRef, {
          boardId,
          fullDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.fullDayTarget,
          halfDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget,
          leaveTarget: DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget,
          trackingStartDate: DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
          seededDec2026: true,
          leaveCheckInEnabled: true,
          updatedByAccountId: adminId,
          isShared: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, settingsPath);
    }
  })();

  seedInFlightByBoard.set(boardId, task);
  try {
    await task;
  } finally {
    seedInFlightByBoard.delete(boardId);
  }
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
  if (isDemoMode) return demoStore.updateCarryForwardSettings(params);
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const fullDayTarget = Math.round(
    clampNumber(params.fullDayTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)
  );
  const halfDayTarget = Math.round(
    clampNumber(params.halfDayTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)
  );
  const leaveTarget = Math.round(
    clampNumber(params.leaveTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET)
  );
  const trackingStartDate = isValidDateKeyString(params.trackingStartDate)
    ? params.trackingStartDate.trim()
    : DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate;

  const ref = doc(db, 'boards', boardId, 'carryForwardSettings', 'default');
  const path = `boards/${boardId}/carryForwardSettings/default`;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updates: Record<string, unknown> = {
        fullDayTarget,
        halfDayTarget,
        leaveTarget,
        trackingStartDate,
        updatedByAccountId: adminId,
        updatedAt: serverTimestamp(),
      };
      if (typeof params.leaveCheckInEnabled === 'boolean') {
        updates.leaveCheckInEnabled = params.leaveCheckInEnabled;
      }
      if ('carryOverYearEnd' in (snap.data() || {})) {
        updates.carryOverYearEnd = deleteField();
      }
      await updateDoc(ref, updates);
    } else {
      await setDoc(ref, {
        boardId,
        fullDayTarget,
        halfDayTarget,
        leaveTarget,
        trackingStartDate,
        seededDec2026: false,
        leaveCheckInEnabled:
          typeof params.leaveCheckInEnabled === 'boolean'
            ? params.leaveCheckInEnabled
            : true,
        updatedByAccountId: adminId,
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * One-time migration for boards created with the legacy carryOverYearEnd field
 * and old default leaveTarget: 6. Resets leaveTarget to 0, backfills halfDayTarget: 3,
 * and removes carryOverYearEnd so future manual admin edits are always preserved.
 */
export async function migrateLegacyCarryForwardSettings(params: {
  boardId: string;
  adminAccountId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.migrateLegacyCarryForwardSettings();
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const ref = doc(db, 'boards', boardId, 'carryForwardSettings', 'default');
  const path = `boards/${boardId}/carryForwardSettings/default`;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() || {};
    if (!('carryOverYearEnd' in data)) return;

    const updates: Record<string, unknown> = {
      carryOverYearEnd: deleteField(),
      updatedByAccountId: adminId,
      updatedAt: serverTimestamp(),
    };
    if (data.leaveTarget === 6) {
      updates.leaveTarget = DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget;
    }
    if (typeof data.halfDayTarget !== 'number') {
      updates.halfDayTarget = DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget;
    }
    await updateDoc(ref, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCarryForwardLeaveCheckInEnabled(params: {
  boardId: string;
  adminAccountId: string;
  enabled: boolean;
}): Promise<void> {
  if (isDemoMode) return demoStore.setCarryForwardLeaveCheckInEnabled(params);
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const enabled = Boolean(params.enabled);
  const ref = doc(db, 'boards', boardId, 'carryForwardSettings', 'default');
  const path = `boards/${boardId}/carryForwardSettings/default`;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updates: Record<string, unknown> = {
        leaveCheckInEnabled: enabled,
        updatedByAccountId: adminId,
        updatedAt: serverTimestamp(),
      };
      if (typeof snap.data()?.halfDayTarget !== 'number') {
        updates.halfDayTarget = DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget;
      }
      await updateDoc(ref, updates);
    } else {
      await setDoc(ref, {
        boardId,
        fullDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.fullDayTarget,
        halfDayTarget: DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget,
        leaveTarget: DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget,
        trackingStartDate: DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
        seededDec2026: false,
        leaveCheckInEnabled: enabled,
        updatedByAccountId: adminId,
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
  if (isDemoMode) return demoStore.addCarryForwardColumn(params);
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const displayName = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  if (!displayName) throw new Error('Please enter a recruiter name.');

  const matchKey = clampString(
    normalizeNameKey(displayName) || displayName.toLowerCase(),
    VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN
  );
  const columnId = sanitizeId(`cf-${matchKey.replace(/\s+/g, '-')}-${Date.now().toString(36).slice(-4)}`);
  const trackingStartDate =
    params.trackingStartDate && isValidDateKeyString(params.trackingStartDate)
      ? params.trackingStartDate.trim()
      : DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate;
  const customDailyTarget =
    typeof params.customDailyTarget === 'number' && params.customDailyTarget >= 0
      ? Math.round(clampNumber(params.customDailyTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
      : -1;

  const path = `boards/${boardId}/carryForwardMembers/${columnId}`;
  try {
    await setDoc(doc(db, 'boards', boardId, 'carryForwardMembers', columnId), {
      columnId,
      boardId,
      displayName,
      matchKey,
      linkedAccountId: params.linkedAccountId ? sanitizeId(params.linkedAccountId) : '',
      sortOrder: Math.round(clampNumber(params.sortOrder, 0, 1000)),
      trackingStartDate,
      scheduleMode: params.scheduleMode === 'half' ? 'half' : 'full',
      customDailyTarget,
      tempHalfDayRanges: [],
      updatedByAccountId: adminId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
  if (isDemoMode) return demoStore.updateCarryForwardColumn(params);
  const boardId = sanitizeId(params.boardId);
  const columnId = sanitizeId(params.columnId);
  const adminId = sanitizeId(params.adminAccountId);
  const path = `boards/${boardId}/carryForwardMembers/${columnId}`;

  const updates: Record<string, unknown> = {
    updatedByAccountId: adminId,
    updatedAt: serverTimestamp(),
  };

  if (params.displayName !== undefined) {
    const clean = clampString(params.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
    if (!clean) throw new Error('Name cannot be empty.');
    updates.displayName = clean;
    updates.matchKey = clampString(
      normalizeNameKey(clean) || clean.toLowerCase(),
      VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN
    );
  }
  if (params.linkedAccountId !== undefined) {
    updates.linkedAccountId = params.linkedAccountId ? sanitizeId(params.linkedAccountId) : '';
  }
  if (params.sortOrder !== undefined) {
    updates.sortOrder = Math.round(clampNumber(params.sortOrder, 0, 1000));
  }
  if (params.trackingStartDate !== undefined && isValidDateKeyString(params.trackingStartDate)) {
    updates.trackingStartDate = params.trackingStartDate.trim();
  }
  if (params.scheduleMode !== undefined) {
    updates.scheduleMode = params.scheduleMode === 'half' ? 'half' : 'full';
  }
  if (params.customDailyTarget !== undefined) {
    updates.customDailyTarget =
      params.customDailyTarget >= 0
        ? Math.round(clampNumber(params.customDailyTarget, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
        : -1;
  }
  if (params.tempHalfDayRanges !== undefined) {
    updates.tempHalfDayRanges = sanitizeTempHalfDayRanges(params.tempHalfDayRanges);
  }

  try {
    await updateDoc(doc(db, 'boards', boardId, 'carryForwardMembers', columnId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCarryForwardColumn(params: {
  boardId: string;
  columnId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.deleteCarryForwardColumn(params);
  const boardId = sanitizeId(params.boardId);
  const columnId = sanitizeId(params.columnId);

  const refsToDelete = [doc(db, 'boards', boardId, 'carryForwardMembers', columnId)];

  try {
    const entriesSnap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'carryForwardEntries'),
        where('boardId', '==', boardId),
        where('columnId', '==', columnId),
        where('isShared', '==', true)
      )
    );
    for (const d of entriesSnap.docs) {
      refsToDelete.push(doc(db, 'boards', boardId, 'carryForwardEntries', d.id));
    }

    const alertsSnap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'carryForwardAlerts'),
        where('boardId', '==', boardId),
        where('columnId', '==', columnId),
        where('isShared', '==', true)
      )
    );
    for (const d of alertsSnap.docs) {
      refsToDelete.push(doc(db, 'boards', boardId, 'carryForwardAlerts', d.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `boards/${boardId}/carryForwardEntries`);
  }

  for (let i = 0; i < refsToDelete.length; i += 400) {
    const chunk = refsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `boards/${boardId}/carryForwardMembers/${columnId}`
      );
    }
  }
}

export async function deleteCarryForwardColumnsForAccount(params: {
  boardId: string;
  accountId: string;
}): Promise<number> {
  if (isDemoMode) return demoStore.deleteCarryForwardColumnsForAccount(params);
  const boardId = sanitizeId(params.boardId);
  const cleanAccountId = sanitizeId(params.accountId);
  if (!cleanAccountId) return 0;

  const fallbackColId = sanitizeId(`cf-${cleanAccountId}`);
  let matchedColIds: string[] = [];

  try {
    const snap = await getDocs(
      query(
        collection(db, 'boards', boardId, 'carryForwardMembers'),
        where('boardId', '==', boardId),
        where('isShared', '==', true)
      )
    );
    matchedColIds = snap.docs
      .filter((d) => {
        const col = d.data() as CarryForwardMember;
        return col.linkedAccountId === cleanAccountId || d.id === fallbackColId;
      })
      .map((d) => d.id);
  } catch {
    return 0;
  }

  for (const columnId of matchedColIds) {
    await deleteCarryForwardColumn({ boardId, columnId }).catch(() => {});
  }
  return matchedColIds.length;
}

export async function cleanupOrphanedCarryForwardColumns(params: {
  boardId: string;
  cfMembers: CarryForwardMember[];
  boardMembers: BoardMember[];
}): Promise<number> {
  if (isDemoMode) return demoStore.cleanupOrphanedCarryForwardColumns(params);
  if (params.boardMembers.length === 0) return 0;
  const orphaned = findOrphanedCarryForwardColumns({
    cfMembers: params.cfMembers,
    boardMembers: params.boardMembers,
  });
  if (orphaned.length === 0) return 0;

  const boardId = sanitizeId(params.boardId);
  for (const col of orphaned) {
    await deleteCarryForwardColumn({ boardId, columnId: col.columnId });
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
  targetOverride?: number; // admin only (-1 when unused)
  highlighted?: boolean; // admin only
}): Promise<void> {
  if (isDemoMode) return demoStore.upsertCarryForwardCell(params);
  const boardId = sanitizeId(params.boardId);
  const columnId = sanitizeId(params.columnId);
  const actorId = sanitizeId(params.actorAccountId);
  if (!isValidDateKeyString(params.dateKey)) {
    throw new Error('Invalid date format.');
  }
  const dateKey = params.dateKey.trim();
  const entryId = buildCarryForwardEntryId(dateKey, columnId);
  const path = `boards/${boardId}/carryForwardEntries/${entryId}`;
  const ref = doc(db, 'boards', boardId, 'carryForwardEntries', entryId);

  const status: CarryForwardEntryStatus = params.status === 'leave' ? 'leave' : 'logged';
  const dayMode: CarryForwardDayMode =
    params.dayMode === 'half' || params.dayMode === 'full' ? params.dayMode : 'auto';
  const doneCount =
    status === 'leave'
      ? 0
      : Math.round(clampNumber(params.doneCount, 0, VALIDATION_LIMITS.MAX_CF_TARGET));
  const note = clampString(params.note || '', VALIDATION_LIMITS.MAX_CF_NOTE_LEN);
  const source: CarryForwardEntrySource =
    params.source || (params.isAdmin ? 'admin' : 'manual');

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updates: Record<string, unknown> = {
        status,
        dayMode,
        doneCount,
        source,
        note,
        updatedByAccountId: actorId,
        updatedAt: serverTimestamp(),
      };
      if (params.isAdmin) {
        if (params.targetOverride !== undefined) {
          updates.targetOverride =
            params.targetOverride >= 0
              ? Math.round(clampNumber(params.targetOverride, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
              : -1;
        }
        if (params.highlighted !== undefined) {
          updates.highlighted = Boolean(params.highlighted);
        }
      }
      await updateDoc(ref, updates);
    } else {
      const targetOverride =
        params.isAdmin && typeof params.targetOverride === 'number' && params.targetOverride >= 0
          ? Math.round(clampNumber(params.targetOverride, 0, VALIDATION_LIMITS.MAX_CF_TARGET))
          : -1;
      const highlighted = params.isAdmin ? Boolean(params.highlighted) : false;

      await setDoc(ref, {
        entryId,
        boardId,
        dateKey,
        columnId,
        status,
        dayMode,
        doneCount,
        targetOverride,
        highlighted,
        source,
        note,
        updatedByAccountId: actorId,
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearCarryForwardCell(params: {
  boardId: string;
  columnId: string;
  dateKey: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.clearCarryForwardCell(params);
  const boardId = sanitizeId(params.boardId);
  const columnId = sanitizeId(params.columnId);
  const entryId = buildCarryForwardEntryId(params.dateKey.trim(), columnId);
  const path = `boards/${boardId}/carryForwardEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'carryForwardEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CarryForwardDateBatchItem {
  columnId: string;
  status: CarryForwardEntryStatus;
  dayMode: CarryForwardDayMode;
  doneCount: number;
  note?: string;
}

/**
 * Atomically saves multiple recruiters' entries for a single date (Fill Date row modal).
 * Uses individual doc checks (<= team size) to preserve createdAt/overrides on updates
 * while requiring zero composite indexes.
 */
export async function saveCarryForwardDateBatch(params: {
  boardId: string;
  dateKey: string;
  adminAccountId: string;
  items: CarryForwardDateBatchItem[];
}): Promise<number> {
  if (isDemoMode) return demoStore.saveCarryForwardDateBatch(params);
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  if (!isValidDateKeyString(params.dateKey)) {
    throw new Error('Invalid date format.');
  }
  const dateKey = params.dateKey.trim();
  const validItems = params.items.filter((i) => Boolean(i.columnId));
  if (validItems.length === 0) return 0;

  const prepared = validItems.map((item) => {
    const columnId = sanitizeId(item.columnId);
    const entryId = buildCarryForwardEntryId(dateKey, columnId);
    const status: CarryForwardEntryStatus = item.status === 'leave' ? 'leave' : 'logged';
    const dayMode: CarryForwardDayMode =
      item.dayMode === 'half' || item.dayMode === 'full' ? item.dayMode : 'auto';
    const doneCount =
      status === 'leave'
        ? 0
        : Math.round(clampNumber(item.doneCount, 0, VALIDATION_LIMITS.MAX_CF_TARGET));
    const note =
      item.note !== undefined
        ? clampString(item.note, VALIDATION_LIMITS.MAX_CF_NOTE_LEN)
        : undefined;
    return {
      columnId,
      entryId,
      ref: doc(db, 'boards', boardId, 'carryForwardEntries', entryId),
      status,
      dayMode,
      doneCount,
      note,
    };
  });

  let snaps;
  try {
    snaps = await Promise.all(prepared.map((p) => getDoc(p.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `boards/${boardId}/carryForwardEntries`);
  }

  for (let i = 0; i < prepared.length; i += 400) {
    const batch = writeBatch(db);
    const slice = prepared.slice(i, i + 400);
    for (let j = 0; j < slice.length; j += 1) {
      const p = slice[j];
      const snap = snaps[i + j];
      if (snap.exists()) {
        const updates: Record<string, unknown> = {
          status: p.status,
          dayMode: p.dayMode,
          doneCount: p.doneCount,
          source: 'admin' as CarryForwardEntrySource,
          updatedByAccountId: adminId,
          updatedAt: serverTimestamp(),
        };
        if (p.note !== undefined) {
          updates.note = p.note;
        }
        batch.update(p.ref, updates);
      } else {
        batch.set(p.ref, {
          entryId: p.entryId,
          boardId,
          dateKey,
          columnId: p.columnId,
          status: p.status,
          dayMode: p.dayMode,
          doneCount: p.doneCount,
          targetOverride: -1,
          highlighted: false,
          source: 'admin' as CarryForwardEntrySource,
          note: p.note ?? '',
          updatedByAccountId: adminId,
          isShared: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}/carryForwardEntries`);
    }
  }

  return prepared.length;
}

export interface LeaveCheckInSubmissionItem {
  dateKey: string;
  reportedStatus: CarryForwardReportedStatus;
  doneCount: number;
  note: string;
}

/**
 * Applies returning recruiter check-in answers immediately to carryForwardEntries
 * and generates unread admin notification docs in carryForwardAlerts.
 */
export async function submitLeaveCheckInBatch(params: {
  boardId: string;
  columnId: string;
  memberName: string;
  actorAccountId: string;
  items: LeaveCheckInSubmissionItem[];
}): Promise<void> {
  if (isDemoMode) return demoStore.submitLeaveCheckInBatch(params);
  const boardId = sanitizeId(params.boardId);
  const columnId = sanitizeId(params.columnId);
  const actorId = sanitizeId(params.actorAccountId);
  const memberName = clampString(params.memberName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
  if (!memberName || params.items.length === 0) return;

  const batch = writeBatch(db);

  for (const item of params.items) {
    if (!isValidDateKeyString(item.dateKey)) continue;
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

    const entryId = buildCarryForwardEntryId(dateKey, columnId);
    batch.set(doc(db, 'boards', boardId, 'carryForwardEntries', entryId), {
      entryId,
      boardId,
      dateKey,
      columnId,
      status: isLeave ? 'leave' : 'logged',
      dayMode,
      doneCount,
      targetOverride: -1,
      highlighted: false,
      source: 'checkin' as CarryForwardEntrySource,
      note,
      updatedByAccountId: actorId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const alertId = sanitizeId(`alert-${dateKey}-${columnId}-${Date.now().toString(36).slice(-4)}`);
    batch.set(doc(db, 'boards', boardId, 'carryForwardAlerts', alertId), {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}/carryForwardEntries`);
  }
}

export async function markCarryForwardAlertRead(params: {
  boardId: string;
  alertId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.markCarryForwardAlertRead(params);
  const boardId = sanitizeId(params.boardId);
  const alertId = sanitizeId(params.alertId);
  const path = `boards/${boardId}/carryForwardAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'boards', boardId, 'carryForwardAlerts', alertId), {
      status: 'read',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllCarryForwardAlertsRead(params: {
  boardId: string;
  alertIds: string[];
}): Promise<void> {
  if (isDemoMode) return demoStore.markAllCarryForwardAlertsRead(params);
  if (params.alertIds.length === 0) return;
  const boardId = sanitizeId(params.boardId);

  for (let i = 0; i < params.alertIds.length; i += 400) {
    const chunk = params.alertIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const rawId of chunk) {
      batch.update(doc(db, 'boards', boardId, 'carryForwardAlerts', sanitizeId(rawId)), {
        status: 'read',
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `boards/${boardId}/carryForwardAlerts`);
    }
  }
}

export function subscribeToCarryForwardHolidays(
  boardId: string,
  onData: (holidays: CarryForwardHoliday[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (isDemoMode) return demoStore.subscribeToCarryForwardHolidays(boardId, onData);
  const cleanBoardId = sanitizeId(boardId);
  const path = `boards/${cleanBoardId}/carryForwardHolidays`;
  const q = query(
    collection(db, 'boards', cleanBoardId, 'carryForwardHolidays'),
    where('boardId', '==', cleanBoardId),
    where('isShared', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as CarryForwardHoliday),
        dateKey: d.id,
      }));
      list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export async function upsertCarryForwardHoliday(params: {
  boardId: string;
  dateKey: string;
  label: string;
  adminAccountId: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.upsertCarryForwardHoliday(params);
  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const dateKey = params.dateKey.trim();
  if (!isValidDateKeyString(dateKey)) {
    throw new Error('Please select a valid holiday date.');
  }
  const label = clampString(params.label || '', VALIDATION_LIMITS.MAX_CF_HOLIDAY_LABEL_LEN);
  if (!label) {
    throw new Error('Please enter a holiday name (for example: Christmas).');
  }
  const ref = doc(db, 'boards', boardId, 'carryForwardHolidays', dateKey);
  const path = `boards/${boardId}/carryForwardHolidays/${dateKey}`;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        label,
        updatedByAccountId: adminId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        dateKey,
        boardId,
        label,
        updatedByAccountId: adminId,
        isShared: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCarryForwardHoliday(params: {
  boardId: string;
  dateKey: string;
}): Promise<void> {
  if (isDemoMode) return demoStore.deleteCarryForwardHoliday(params);
  const boardId = sanitizeId(params.boardId);
  const dateKey = params.dateKey.trim();
  const path = `boards/${boardId}/carryForwardHolidays/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'carryForwardHolidays', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Admin helper to automatically create Carry Forward columns for any existing
 * non-admin workspace accounts or board members missing from the sheet (e.g. Gopal).
 */
export async function syncMissingTeamColumnsToCarryForward(params: {
  boardId: string;
  adminAccountId: string;
  cfMembers: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  trackingStartDate?: string;
}): Promise<number> {
  if (isDemoMode) return demoStore.syncMissingTeamColumnsToCarryForward(params);
  const missing = findMissingTeamMembersForCarryForward({
    cfMembers: params.cfMembers,
    workspaceProfiles: params.workspaceProfiles,
    boardMembers: params.boardMembers,
  });
  if (missing.length === 0) return 0;

  const boardId = sanitizeId(params.boardId);
  const adminId = sanitizeId(params.adminAccountId);
  const startDate =
    params.trackingStartDate && isValidDateKeyString(params.trackingStartDate)
      ? params.trackingStartDate.trim()
      : toLocalDateKey(new Date());

  let maxOrder = params.cfMembers.reduce(
    (max, col) => (col.sortOrder > max ? col.sortOrder : max),
    0
  );

  const batch = writeBatch(db);
  for (const candidate of missing) {
    maxOrder += 1;
    const cleanName = clampString(candidate.displayName, VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
    const matchKey = clampString(
      normalizeNameKey(cleanName) || cleanName.toLowerCase(),
      VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN
    );
    const columnId = sanitizeId(`cf-${candidate.accountId}`);
    batch.set(doc(db, 'boards', boardId, 'carryForwardMembers', columnId), {
      columnId,
      boardId,
      displayName: cleanName,
      matchKey,
      linkedAccountId: sanitizeId(candidate.accountId),
      sortOrder: Math.min(1000, maxOrder),
      trackingStartDate: startDate,
      scheduleMode: 'full',
      customDailyTarget: -1,
      tempHalfDayRanges: [],
      updatedByAccountId: adminId,
      isShared: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}/carryForwardMembers`);
  }
  return missing.length;
}
