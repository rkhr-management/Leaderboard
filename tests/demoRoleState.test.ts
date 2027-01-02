import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_ROLE_STORAGE_KEY,
  getDemoRoleSubtitle,
  getInitials,
  isDemoRole,
  readStoredDemoRole,
  resolveInitialDemoRole,
  resolveTabAfterRoleSwitch,
  writeStoredDemoRole,
  type StorageLike,
} from '../src/utils/demoRoleState';

function createMockStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('demoRoleState helpers', () => {
  it('validates demo roles strictly', () => {
    assert.equal(isDemoRole('admin'), true);
    assert.equal(isDemoRole('recruiter'), true);
    assert.equal(isDemoRole('viewer'), true);
    assert.equal(isDemoRole('owner'), false);
    assert.equal(isDemoRole(''), false);
    assert.equal(isDemoRole(null), false);
    assert.equal(isDemoRole(undefined), false);
  });

  it('defaults to admin on first visit with no stored role', () => {
    const storage = createMockStorage();
    assert.equal(readStoredDemoRole(storage), null);
    assert.equal(resolveInitialDemoRole(storage), 'admin');
  });

  it('persists and restores valid demo role across reloads', () => {
    const storage = createMockStorage();
    writeStoredDemoRole('recruiter', storage);
    assert.equal(storage.getItem(DEMO_ROLE_STORAGE_KEY), 'recruiter');
    assert.equal(readStoredDemoRole(storage), 'recruiter');
    assert.equal(resolveInitialDemoRole(storage), 'recruiter');

    writeStoredDemoRole('viewer', storage);
    assert.equal(resolveInitialDemoRole(storage), 'viewer');
  });

  it('falls back to admin when stored value is invalid or storage throws', () => {
    const badStorage = createMockStorage({ [DEMO_ROLE_STORAGE_KEY]: 'invalid-role' });
    assert.equal(readStoredDemoRole(badStorage), null);
    assert.equal(resolveInitialDemoRole(badStorage), 'admin');

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    assert.equal(readStoredDemoRole(throwingStorage), null);
    assert.equal(resolveInitialDemoRole(throwingStorage), 'admin');
    assert.doesNotThrow(() => writeStoredDemoRole('admin', throwingStorage));
    assert.equal(resolveInitialDemoRole(null), 'admin');
  });

  it('switches away from admin-only insights tab for non-admin roles', () => {
    assert.equal(resolveTabAfterRoleSwitch('insights', 'recruiter'), 'leaderboard');
    assert.equal(resolveTabAfterRoleSwitch('insights', 'viewer'), 'leaderboard');
    assert.equal(resolveTabAfterRoleSwitch('insights', 'admin'), 'insights');
    assert.equal(resolveTabAfterRoleSwitch('activity', 'recruiter'), 'activity');
    assert.equal(resolveTabAfterRoleSwitch('badges', 'viewer'), 'badges');
    assert.equal(resolveTabAfterRoleSwitch('manage', 'viewer'), 'manage');
  });

  it('builds initials and synced role subtitle labels', () => {
    assert.equal(getInitials('Priya Nair'), 'PN');
    assert.equal(getInitials('RK HR Admin'), 'RA');
    assert.equal(getInitials('Rohan'), 'RO');
    assert.equal(getInitials('   '), 'U');
    assert.equal(getDemoRoleSubtitle('admin'), 'Demo · Admin');
    assert.equal(getDemoRoleSubtitle('recruiter'), 'Demo · Recruiter');
    assert.equal(getDemoRoleSubtitle('viewer'), 'Demo · Viewer');
  });
});
