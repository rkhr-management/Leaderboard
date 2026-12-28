import type { AccountSession, BoardMember, WorkspaceProfile } from '../types';
import { ADMIN_ACCOUNT_ID, ADMIN_EMAIL } from '../types';

export type AdminPermissionKey =
  | 'carryForward'
  | 'leaderboardScoring'
  | 'insights'
  | 'teamManagement'
  | 'rulesAndSettings'
  | 'deleteEntries';

export interface AdminPermissions {
  carryForward: boolean;
  leaderboardScoring: boolean;
  insights: boolean;
  teamManagement: boolean;
  rulesAndSettings: boolean;
  deleteEntries: boolean;
}

export interface AdminPermissionOption {
  key: AdminPermissionKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const ADMIN_PERMISSION_KEYS: readonly AdminPermissionKey[] = [
  'carryForward',
  'leaderboardScoring',
  'insights',
  'teamManagement',
  'rulesAndSettings',
  'deleteEntries',
] as const;

export const ADMIN_PERMISSION_OPTIONS: readonly AdminPermissionOption[] = [
  {
    key: 'carryForward',
    label: 'Carry Forward',
    shortLabel: 'Carry Forward',
    description: 'Edit all teammates’ CV counts, targets, schedules, holidays, Fill Date, alerts & check-in setting.',
  },
  {
    key: 'leaderboardScoring',
    label: 'Leaderboard Scoring',
    shortLabel: 'Leaderboard',
    description: 'Add and edit score entries for any teammate on the leaderboard.',
  },
  {
    key: 'insights',
    label: 'Insights & Reports',
    shortLabel: 'Insights',
    description: 'Open the Insights tab and view team analytics & trend reports.',
  },
  {
    key: 'teamManagement',
    label: 'Team & Password Resets',
    shortLabel: 'Team',
    description: 'Add, restore, or remove teammates and approve or dismiss password reset requests.',
  },
  {
    key: 'rulesAndSettings',
    label: 'Rules & Board Settings',
    shortLabel: 'Rules',
    description: 'Create, edit, or delete score metrics, multipliers, daily targets & scoring policy.',
  },
  {
    key: 'deleteEntries',
    label: 'Delete Activity Entries',
    shortLabel: 'Delete Entries',
    description: 'Delete score entries from the Activity Feed and Leaderboard drawer.',
  },
] as const;

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissions = {
  carryForward: true,
  leaderboardScoring: true,
  insights: false,
  teamManagement: false,
  rulesAndSettings: false,
  deleteEntries: false,
};

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  carryForward: true,
  leaderboardScoring: true,
  insights: true,
  teamManagement: true,
  rulesAndSettings: true,
  deleteEntries: true,
};

export const EMPTY_ADMIN_PERMISSIONS: AdminPermissions = {
  carryForward: false,
  leaderboardScoring: false,
  insights: false,
  teamManagement: false,
  rulesAndSettings: false,
  deleteEntries: false,
};

export function isValidAdminPermissionsMap(raw: unknown): raw is Partial<AdminPermissions> {
  return Boolean(raw && typeof raw === 'object' && !Array.isArray(raw));
}

export function normalizeAdminPermissions(
  raw?: Partial<AdminPermissions> | null,
  fallback: AdminPermissions = FULL_ADMIN_PERMISSIONS
): AdminPermissions {
  if (!isValidAdminPermissionsMap(raw)) {
    return { ...fallback };
  }
  return {
    carryForward:
      typeof raw.carryForward === 'boolean' ? raw.carryForward : false,
    leaderboardScoring:
      typeof raw.leaderboardScoring === 'boolean' ? raw.leaderboardScoring : false,
    insights:
      typeof raw.insights === 'boolean' ? raw.insights : false,
    teamManagement:
      typeof raw.teamManagement === 'boolean' ? raw.teamManagement : false,
    rulesAndSettings:
      typeof raw.rulesAndSettings === 'boolean' ? raw.rulesAndSettings : false,
    deleteEntries:
      typeof raw.deleteEntries === 'boolean' ? raw.deleteEntries : false,
  };
}

export function countGrantedPermissions(perms: AdminPermissions): number {
  let count = 0;
  for (const key of ADMIN_PERMISSION_KEYS) {
    if (perms[key] === true) count += 1;
  }
  return count;
}

export function hasAnyAdminPermission(perms: AdminPermissions): boolean {
  return countGrantedPermissions(perms) > 0;
}

export function hasLegacyFullAdminAccess(
  isAdmin?: boolean,
  adminPermissions?: Partial<AdminPermissions> | null
): boolean {
  return isAdmin === true && !isValidAdminPermissionsMap(adminPermissions);
}

/**
 * Resolves the effective permissions for a specific teammate record.
 * - Primary Admin always has full access.
 * - Legacy admins (isAdmin: true with no adminPermissions map saved) retain full access.
 * - Explicit adminPermissions maps are enforced strictly.
 */
export function resolveAccountAdminPermissions(params: {
  isPrimary: boolean;
  isAdmin?: boolean;
  adminPermissions?: Partial<AdminPermissions> | null;
}): AdminPermissions {
  if (params.isPrimary) {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  if (params.isAdmin !== true) {
    return { ...EMPTY_ADMIN_PERMISSIONS };
  }
  if (!isValidAdminPermissionsMap(params.adminPermissions)) {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  return normalizeAdminPermissions(params.adminPermissions, EMPTY_ADMIN_PERMISSIONS);
}

function isPrimarySession(session: AccountSession | null): boolean {
  if (!session) return false;
  return (
    session.email.trim().toLowerCase() === ADMIN_EMAIL ||
    session.accountId === ADMIN_ACCOUNT_ID
  );
}

/**
 * Resolves the effective permissions for the currently signed-in session.
 * If both a board member record and a workspace profile exist with isAdmin: true,
 * we prefer the explicit adminPermissions map when present (and fall back to
 * workspace profile first, matching the authoritative workspace record).
 */
export function resolveEffectiveAdminPermissions(
  session: AccountSession | null,
  members?: BoardMember[],
  workspaceProfiles?: WorkspaceProfile[]
): AdminPermissions {
  if (!session) {
    return { ...EMPTY_ADMIN_PERMISSIONS };
  }
  if (isPrimarySession(session)) {
    return { ...FULL_ADMIN_PERMISSIONS };
  }

  const profile = workspaceProfiles?.find((p) => p.accountId === session.accountId);
  const ownMemberId = `member-${session.accountId}`;
  const member = members?.find(
    (m) => m.linkedAccountId === session.accountId || m.id === ownMemberId
  );

  const profileIsAdmin = profile?.isAdmin === true;
  const memberIsAdmin = member?.isAdmin === true;

  if (!profileIsAdmin && !memberIsAdmin) {
    return { ...EMPTY_ADMIN_PERMISSIONS };
  }

  // Prefer whichever admin record carries an explicit permissions map
  if (profileIsAdmin && isValidAdminPermissionsMap(profile?.adminPermissions)) {
    return normalizeAdminPermissions(profile!.adminPermissions, EMPTY_ADMIN_PERMISSIONS);
  }
  if (memberIsAdmin && isValidAdminPermissionsMap(member?.adminPermissions)) {
    return normalizeAdminPermissions(member!.adminPermissions, EMPTY_ADMIN_PERMISSIONS);
  }

  // Legacy delegated admin with no saved map keeps full access until edited
  return { ...FULL_ADMIN_PERMISSIONS };
}

export function summarizeAdminPermissions(
  perms: AdminPermissions,
  options?: { isLegacy?: boolean }
): string {
  const count = countGrantedPermissions(perms);
  if (count === 0) return 'No admin access';
  if (count === ADMIN_PERMISSION_KEYS.length) {
    return options?.isLegacy ? 'Full access · Legacy' : 'Full access (6/6)';
  }
  const labels = ADMIN_PERMISSION_OPTIONS.filter((opt) => perms[opt.key]).map(
    (opt) => opt.shortLabel
  );
  return labels.join(' · ');
}
