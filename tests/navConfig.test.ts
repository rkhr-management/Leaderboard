import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_ROLE_OPTIONS,
  NAV_GROUPS,
  NAV_ITEMS,
  getMobileNavItems,
  getNavGroups,
  getRoleLabel,
  getTabMeta,
  type AppTabId,
  type DemoRole,
} from '../src/utils/navConfig';

const ALL_TAB_IDS: AppTabId[] = [
  'leaderboard',
  'sheet',
  'badges',
  'guide',
  'insights',
  'activity',
  'manage',
];

test('NAV_ITEMS covers all 7 PointLedger tabs uniquely with complete metadata', () => {
  assert.equal(NAV_ITEMS.length, 7);
  const ids = NAV_ITEMS.map((item) => item.id);
  assert.equal(new Set(ids).size, 7);
  for (const expectedId of ALL_TAB_IDS) {
    assert.ok(ids.includes(expectedId), `Missing tab: ${expectedId}`);
  }
  for (const item of NAV_ITEMS) {
    assert.ok(item.label.trim().length > 0, `Empty label for ${item.id}`);
    assert.ok(item.title.trim().length > 0, `Empty title for ${item.id}`);
    assert.ok(item.subtitle.trim().length > 0, `Empty subtitle for ${item.id}`);
    assert.ok(item.icon.trim().length > 0, `Empty icon key for ${item.id}`);
  }
});

test('getNavGroups returns Core, Operations, and System groups with admin gating on Insights', () => {
  assert.equal(NAV_GROUPS.length, 3);

  const adminGroups = getNavGroups(true);
  assert.deepEqual(
    adminGroups.map((g) => g.label),
    ['Core', 'Operations', 'System']
  );
  assert.deepEqual(
    adminGroups.map((g) => g.items.map((i) => i.id)),
    [
      ['leaderboard', 'activity', 'badges'],
      ['sheet', 'insights'],
      ['guide', 'manage'],
    ]
  );

  const memberGroups = getNavGroups(false);
  assert.deepEqual(
    memberGroups.map((g) => g.items.map((i) => i.id)),
    [
      ['leaderboard', 'activity', 'badges'],
      ['sheet'],
      ['guide', 'manage'],
    ]
  );
});

test('getMobileNavItems splits primary and overflow tabs with no overlap or omission', () => {
  for (const isAdmin of [true, false]) {
    const { primary, more } = getMobileNavItems(isAdmin);
    assert.equal(primary.length, 4, `Expected 4 primary tabs for isAdmin=${isAdmin}`);

    const primaryIds = primary.map((i) => i.id);
    const moreIds = more.map((i) => i.id);
    const combined = [...primaryIds, ...moreIds];

    assert.equal(new Set(combined).size, combined.length, 'Primary and more tabs must not overlap');
    assert.ok(primaryIds.includes('leaderboard'), 'Leaderboard must be primary on mobile');
    assert.ok(primaryIds.includes('sheet'), 'Carry Forward must be primary on mobile');

    if (isAdmin) {
      assert.equal(combined.length, 7);
      assert.ok(combined.includes('insights'));
    } else {
      assert.equal(combined.length, 6);
      assert.ok(!combined.includes('insights'));
    }
  }
});

test('getTabMeta returns metadata for every tab and preserves badge keys', () => {
  for (const id of ALL_TAB_IDS) {
    const meta = getTabMeta(id);
    assert.equal(meta.id, id);
    assert.ok(meta.title.length > 0);
    assert.ok(meta.subtitle.length > 0);
  }
  assert.equal(getTabMeta('insights').adminOnly, true);
  assert.equal(getTabMeta('sheet').badgeKey, 'alerts');
  assert.equal(getTabMeta('manage').badgeKey, 'resets');
});

test('DEMO_ROLE_OPTIONS and getRoleLabel support admin, recruiter, and viewer', () => {
  const roles: DemoRole[] = ['admin', 'recruiter', 'viewer'];
  assert.deepEqual(
    DEMO_ROLE_OPTIONS.map((r) => r.role),
    roles
  );
  assert.equal(getRoleLabel('admin'), 'Admin');
  assert.equal(getRoleLabel('recruiter'), 'Recruiter');
  assert.equal(getRoleLabel('viewer'), 'Viewer');
  for (const option of DEMO_ROLE_OPTIONS) {
    assert.ok(option.description.trim().length > 0);
  }
});
