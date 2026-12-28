import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  BoardMember,
  DEFAULT_BOARD_ID,
  WorkspaceProfile,
} from '../src/types';
import {
  countGrantedPermissions,
  DEFAULT_ADMIN_PERMISSIONS,
  EMPTY_ADMIN_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
  hasLegacyFullAdminAccess,
  normalizeAdminPermissions,
  resolveAccountAdminPermissions,
  resolveEffectiveAdminPermissions,
  summarizeAdminPermissions,
} from '../src/utils/adminPermissions';
import {
  resetDemoData,
  setMemberAdminStatus,
  setWorkspaceProfileAdminStatus,
  subscribeToMembers,
  subscribeToWorkspaceProfiles,
} from '../src/services/demoStore';
import { createDemoTimestamp } from '../src/services/demoSeed';

const ts = () => createDemoTimestamp(1_766_000_000_000);

function makeMember(overrides: Partial<BoardMember>): BoardMember {
  return {
    id: 'member-acct-user-1',
    boardId: DEFAULT_BOARD_ID,
    name: 'Priya Sharma',
    role: 'Recruiter',
    avatarColor: '#0F2942',
    addedByAccountId: ADMIN_ACCOUNT_ID,
    linkedAccountId: 'acct-user-1',
    isShared: true,
    createdAt: ts(),
    updatedAt: ts(),
    ...overrides,
  };
}

function makeProfile(overrides: Partial<WorkspaceProfile>): WorkspaceProfile {
  return {
    accountId: 'acct-user-1',
    name: 'Priya Sharma',
    department: 'Recruiting',
    isShared: true,
    createdAt: ts(),
    updatedAt: ts(),
    ...overrides,
  };
}

test('DEFAULT_ADMIN_PERMISSIONS checks only Carry Forward and Leaderboard Scoring', () => {
  assert.deepEqual(DEFAULT_ADMIN_PERMISSIONS, {
    carryForward: true,
    leaderboardScoring: true,
    insights: false,
    teamManagement: false,
    rulesAndSettings: false,
    deleteEntries: false,
  });
  assert.equal(countGrantedPermissions(DEFAULT_ADMIN_PERMISSIONS), 2);
  assert.equal(summarizeAdminPermissions(DEFAULT_ADMIN_PERMISSIONS), 'Carry Forward · Leaderboard');
});

test('Primary Admin always gets full access regardless of records', () => {
  const perms = resolveEffectiveAdminPermissions(
    {
      accountId: ADMIN_ACCOUNT_ID,
      name: 'Admin',
      email: ADMIN_EMAIL,
      department: 'Leadership',
    },
    [],
    []
  );
  assert.deepEqual(perms, FULL_ADMIN_PERMISSIONS);
});

test('Signed-out users and non-admin members get zero admin permissions', () => {
  assert.deepEqual(resolveEffectiveAdminPermissions(null, [], []), EMPTY_ADMIN_PERMISSIONS);
  const perms = resolveEffectiveAdminPermissions(
    {
      accountId: 'acct-user-1',
      name: 'Priya',
      email: 'priya@rkhrm.com',
      department: 'Recruiting',
    },
    [makeMember({ isAdmin: false })],
    [makeProfile({ isAdmin: false })]
  );
  assert.deepEqual(perms, EMPTY_ADMIN_PERMISSIONS);
});

test('Legacy admins (isAdmin: true without adminPermissions map) keep full access', () => {
  assert.equal(hasLegacyFullAdminAccess(true, undefined), true);
  assert.equal(hasLegacyFullAdminAccess(true, DEFAULT_ADMIN_PERMISSIONS), false);
  const perms = resolveEffectiveAdminPermissions(
    {
      accountId: 'acct-user-1',
      name: 'Priya',
      email: 'priya@rkhrm.com',
      department: 'Recruiting',
    },
    [makeMember({ isAdmin: true })],
    [makeProfile({ isAdmin: true })]
  );
  assert.deepEqual(perms, FULL_ADMIN_PERMISSIONS);
  assert.equal(
    summarizeAdminPermissions(perms, { isLegacy: true }),
    'Full access · Legacy'
  );
});

test('Explicit adminPermissions map is enforced strictly and overrides legacy fallback', () => {
  const custom = {
    carryForward: true,
    leaderboardScoring: false,
    insights: true,
    teamManagement: false,
    rulesAndSettings: false,
    deleteEntries: false,
  };
  const perms = resolveEffectiveAdminPermissions(
    {
      accountId: 'acct-user-1',
      name: 'Priya',
      email: 'priya@rkhrm.com',
      department: 'Recruiting',
    },
    [makeMember({ isAdmin: true })], // legacy on member
    [makeProfile({ isAdmin: true, adminPermissions: custom })] // explicit on profile
  );
  assert.deepEqual(perms, custom);
  assert.equal(summarizeAdminPermissions(perms), 'Carry Forward · Insights');
});

test('resolveAccountAdminPermissions and normalizeAdminPermissions handle partial or empty maps safely', () => {
  const normalized = normalizeAdminPermissions({ carryForward: true });
  assert.equal(normalized.carryForward, true);
  assert.equal(normalized.insights, false);
  assert.equal(normalized.deleteEntries, false);

  const nonAdmin = resolveAccountAdminPermissions({
    isPrimary: false,
    isAdmin: false,
    adminPermissions: FULL_ADMIN_PERMISSIONS,
  });
  assert.deepEqual(nonAdmin, EMPTY_ADMIN_PERMISSIONS);
});

test('demoStore persists custom adminPermissions across member and profile updates and clears on revoke', async () => {
  resetDemoData();
  let latestMembers: BoardMember[] = [];
  let latestProfiles: WorkspaceProfile[] = [];
  const unsubM = subscribeToMembers(DEFAULT_BOARD_ID, (m) => {
    latestMembers = m;
  });
  const unsubP = subscribeToWorkspaceProfiles((p) => {
    latestProfiles = p;
  });
  try {
    const target = latestMembers.find(
      (m) => m.linkedAccountId && m.linkedAccountId !== ADMIN_ACCOUNT_ID
    );
    assert.ok(target, 'Expected a non-primary teammate in demo dataset');

    const custom = {
      carryForward: true,
      leaderboardScoring: false,
      insights: true,
      teamManagement: true,
      rulesAndSettings: false,
      deleteEntries: false,
    };

    await setMemberAdminStatus({
      boardId: DEFAULT_BOARD_ID,
      memberId: target.id,
      isAdmin: true,
      linkedAccountId: target.linkedAccountId,
      adminPermissions: custom,
    });

    const updatedMember = latestMembers.find((m) => m.id === target.id);
    const updatedProfile = latestProfiles.find((p) => p.accountId === target.linkedAccountId);
    assert.equal(updatedMember?.isAdmin, true);
    assert.deepEqual(updatedMember?.adminPermissions, custom);
    assert.equal(updatedProfile?.isAdmin, true);
    assert.deepEqual(updatedProfile?.adminPermissions, custom);

    await setWorkspaceProfileAdminStatus({
      boardId: DEFAULT_BOARD_ID,
      accountId: target.linkedAccountId,
      isAdmin: false,
    });

    const revokedMember = latestMembers.find((m) => m.id === target.id);
    const revokedProfile = latestProfiles.find((p) => p.accountId === target.linkedAccountId);
    assert.equal(revokedMember?.isAdmin, false);
    assert.equal(revokedMember?.adminPermissions, undefined);
    assert.equal(revokedProfile?.isAdmin, false);
    assert.equal(revokedProfile?.adminPermissions, undefined);
  } finally {
    unsubM();
    unsubP();
  }
});
