import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  ALL_STARTER_METRICS,
  CANDIDATE_SOURCES,
  GOOGLE_REVIEW_BONUS,
  RECRUITMENT_STAGES,
  VALIDATION_LIMITS,
} from '../src/types';
import { computeMonthlyHallOfFame } from '../src/utils/trophies';
import { getCurrentMonthKey, toDateKey } from '../src/utils/dateUtils';
import { createDemoTimestamp, generateDemoDataset } from '../src/services/demoSeed';

test('createDemoTimestamp returns a Firestore-compatible Timestamp-like object', () => {
  const ms = new Date('2026-12-26T10:30:45.123Z').getTime();
  const ts = createDemoTimestamp(ms);

  assert.equal(ts.toMillis(), ms);
  assert.equal(ts.toDate().getTime(), ms);
  assert.equal(ts.seconds, Math.floor(ms / 1000));
  assert.equal(ts.nanoseconds, 123_000_000);
});

test('generateDemoDataset is deterministic for the same seed', () => {
  const a = generateDemoDataset(42);
  const b = generateDemoDataset(42);

  assert.deepEqual(Object.keys(a.boards), Object.keys(b.boards));
  assert.equal(Object.keys(a.entries['team-main']).length, Object.keys(b.entries['team-main']).length);
  const firstEntryId = Object.keys(a.entries['team-main'])[0];
  assert.equal(
    a.entries['team-main'][firstEntryId].totalPoints,
    b.entries['team-main'][firstEntryId].totalPoints
  );
});

test('generateDemoDataset creates 2 boards with full recruitment metrics', () => {
  const ds = generateDemoDataset(101);
  const boardIds = Object.keys(ds.boards).sort();
  assert.deepEqual(boardIds, ['team-exec', 'team-main']);

  const expectedMetricIds = [
    ...RECRUITMENT_STAGES.map((m) => m.id),
    ...CANDIDATE_SOURCES.map((m) => m.id),
    GOOGLE_REVIEW_BONUS.id,
  ].sort();

  for (const boardId of boardIds) {
    assert.equal(ds.boards[boardId].isShared, true);
    assert.equal(ds.boards[boardId].status, 'active');
    const metricIds = Object.keys(ds.metrics[boardId] || {}).sort();
    assert.deepEqual(metricIds, expectedMetricIds);
    assert.equal(metricIds.length, ALL_STARTER_METRICS.length);
  }
});

test('generateDemoDataset creates 8 realistic recruiters including Demo Admin and Demo Recruiter', () => {
  const ds = generateDemoDataset(101);
  const mainMembers = Object.values(ds.members['team-main']);
  assert.equal(mainMembers.length, 8);

  const adminMember = mainMembers.find(
    (m) => m.linkedAccountId === ADMIN_ACCOUNT_ID && m.isAdmin === true
  );
  assert.ok(adminMember, 'Expected Demo Admin member linked to ADMIN_ACCOUNT_ID');
  assert.ok(ds.accounts[ADMIN_ACCOUNT_ID], 'Expected Demo Admin account record');
  assert.ok(
    ds.workspaceProfiles[ADMIN_ACCOUNT_ID]?.isAdmin === true,
    'Expected Demo Admin workspace profile with isAdmin=true'
  );
  assert.ok(ADMIN_EMAIL.includes('@'));

  const recruiterMember = mainMembers.find(
    (m) => m.linkedAccountId === 'acct-demo-recruiter' && !m.isAdmin
  );
  assert.ok(recruiterMember, 'Expected Demo Recruiter member');

  const uniqueColors = new Set(mainMembers.map((m) => m.avatarColor));
  assert.ok(uniqueColors.size >= 6, 'Expected distinct avatar colors');

  const uniqueRoles = new Set(mainMembers.map((m) => m.role));
  assert.ok(uniqueRoles.size >= 6, 'Expected distinct recruiter roles');
});

test('generateDemoDataset creates 180+ valid ScoreEntry records populating Hall of Fame and today', () => {
  const ds = generateDemoDataset(2026);
  const members = Object.values(ds.members['team-main']);
  const entries = Object.values(ds.entries['team-main']);

  assert.ok(entries.length >= 180, `Expected >= 180 entries, got ${entries.length}`);

  const todayKey = toDateKey(Date.now());
  const todayEntries = entries.filter((e) => toDateKey(e.createdAt.toMillis()) === todayKey);
  assert.ok(todayEntries.length >= 4, `Expected >= 4 entries today, got ${todayEntries.length}`);

  for (const e of entries) {
    assert.ok(VALIDATION_LIMITS.ID_PATTERN.test(e.id), `Invalid entry id: ${e.id}`);
    assert.ok(e.id.length <= VALIDATION_LIMITS.MAX_ID_LEN);
    assert.ok(e.memberName.length <= VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN);
    assert.ok(e.metricName.length <= VALIDATION_LIMITS.MAX_METRIC_NAME_LEN);
    assert.ok(e.note.length <= VALIDATION_LIMITS.MAX_NOTE_LEN);
    assert.ok(
      e.basePoints >= VALIDATION_LIMITS.MIN_BASE_POINTS &&
        e.basePoints <= VALIDATION_LIMITS.MAX_BASE_POINTS
    );
    assert.ok(
      e.multiplier >= VALIDATION_LIMITS.MIN_MULTIPLIER &&
        e.multiplier <= VALIDATION_LIMITS.MAX_MULTIPLIER
    );
    assert.ok(
      e.totalPoints >= VALIDATION_LIMITS.MIN_TOTAL_POINTS &&
        e.totalPoints <= VALIDATION_LIMITS.MAX_TOTAL_POINTS
    );
    assert.equal(e.isShared, true);
  }

  const hall = computeMonthlyHallOfFame(members, entries, getCurrentMonthKey());
  assert.ok(hall.length >= 2, `Expected >= 2 completed months in Hall of Fame, got ${hall.length}`);
  assert.equal(hall[0].winners.length, 3);
});

test('generateDemoDataset creates carry-forward data, workspace profiles, and 1 sample password reset request', () => {
  const ds = generateDemoDataset(7);
  const settings = ds.carryForwardSettings['team-main'];
  assert.ok(settings, 'Expected carryForwardSettings for team-main');
  assert.equal(settings.fullDayTarget, 6);
  assert.equal(settings.halfDayTarget, 3);
  assert.equal(settings.leaveTarget, 0);

  const cfMembers = Object.values(ds.carryForwardMembers['team-main']);
  assert.ok(cfMembers.length >= 5, 'Expected carry-forward member columns');

  const cfEntries = Object.values(ds.carryForwardEntries['team-main']);
  assert.ok(cfEntries.length >= 20, 'Expected carry-forward entries for current month');

  const holidays = Object.values(ds.carryForwardHolidays['team-main']);
  assert.ok(holidays.length >= 1, 'Expected sample holidays');

  const alerts = Object.values(ds.carryForwardAlerts['team-main']);
  assert.ok(alerts.length >= 2 && alerts.length <= 4, `Expected 2-3 alerts, got ${alerts.length}`);

  const profiles = Object.values(ds.workspaceProfiles);
  assert.equal(profiles.length, 8);

  const resets = Object.values(ds.passwordResetRequests);
  assert.equal(resets.length, 1);
  assert.equal(resets[0].status, 'pending');
});
