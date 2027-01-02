import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTabUrl,
  getTabSlug,
  parseTabFromUrl,
  TAB_URL_SLUGS,
  type AppTabId,
} from '../src/utils/navConfig';

test('getTabSlug maps leaderboard to empty string and all other tabs to stable slugs', () => {
  const expected: Record<AppTabId, string> = {
    leaderboard: '',
    activity: 'activity',
    badges: 'badges',
    insights: 'insights',
    guide: 'guide',
    manage: 'manage',
  };

  assert.deepEqual(TAB_URL_SLUGS, expected);
  for (const [tabId, slug] of Object.entries(expected) as Array<[AppTabId, string]>) {
    assert.equal(getTabSlug(tabId), slug);
  }
});

test('parseTabFromUrl handles ?tab slugs, aliases, hash fallbacks, and invalid values', () => {
  assert.equal(parseTabFromUrl('?tab=activity'), 'activity');
  assert.equal(parseTabFromUrl('?tab=badges'), 'badges');
  assert.equal(parseTabFromUrl('?tab=insights'), 'insights');
  assert.equal(parseTabFromUrl('?tab=guide'), 'guide');
  assert.equal(parseTabFromUrl('?tab=how-to-use'), 'guide');
  assert.equal(parseTabFromUrl('?tab=manage'), 'manage');
  assert.equal(parseTabFromUrl('?tab=rules-and-team'), 'manage');
  assert.equal(parseTabFromUrl('?tab=leaderboard'), 'leaderboard');
  assert.equal(parseTabFromUrl('?board=sales&tab=INSIGHTS'), 'insights');

  // Removed Carry Forward aliases return null
  assert.equal(parseTabFromUrl('?tab=carry-forward'), null);
  assert.equal(parseTabFromUrl('?tab=sheet'), null);
  assert.equal(parseTabFromUrl('?tab=carryforward'), null);
  assert.equal(parseTabFromUrl('?tab=cf'), null);

  // Hash fallbacks for shared links
  assert.equal(parseTabFromUrl('', '#carry-forward'), null);
  assert.equal(parseTabFromUrl('', '#/badges'), 'badges');
  assert.equal(parseTabFromUrl('', '#insights'), 'insights');

  // Query param wins over hash
  assert.equal(parseTabFromUrl('?tab=activity', '#badges'), 'activity');

  // Missing or invalid values return null
  assert.equal(parseTabFromUrl(''), null);
  assert.equal(parseTabFromUrl('?board=team-main'), null);
  assert.equal(parseTabFromUrl('?tab=unknown-tab'), null);
  assert.equal(parseTabFromUrl('', '#not-a-tab'), null);
});

test('buildTabUrl builds clean GitHub Pages URLs and preserves non-default boards', () => {
  const ghBase = 'https://rkhr-management.github.io/Leaderboard/';

  assert.equal(
    buildTabUrl(ghBase, 'leaderboard', { boardId: 'team-main', defaultBoardId: 'team-main' }),
    'https://rkhr-management.github.io/Leaderboard/'
  );
  assert.equal(
    buildTabUrl(ghBase, 'badges', { boardId: 'team-main', defaultBoardId: 'team-main' }),
    'https://rkhr-management.github.io/Leaderboard/?tab=badges'
  );
  assert.equal(
    buildTabUrl(
      'https://rkhr-management.github.io/Leaderboard/?board=team-main&tab=activity#old',
      'insights',
      { boardId: 'team-main', defaultBoardId: 'team-main' }
    ),
    'https://rkhr-management.github.io/Leaderboard/?tab=insights'
  );
  assert.equal(
    buildTabUrl(ghBase, 'activity', { boardId: 'sales-q1', defaultBoardId: 'team-main' }),
    'https://rkhr-management.github.io/Leaderboard/?board=sales-q1&tab=activity'
  );
  assert.equal(
    buildTabUrl(
      'https://rkhr-management.github.io/Leaderboard/?board=sales-q1&tab=insights',
      'leaderboard',
      { boardId: 'sales-q1', defaultBoardId: 'team-main' }
    ),
    'https://rkhr-management.github.io/Leaderboard/?board=sales-q1'
  );
});
