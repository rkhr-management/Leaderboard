import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeLeaderboardKpiStats,
  computeProgressPct,
  getPodiumOrder,
} from '../src/utils/leaderboardStats';
import type { BoardMember, LeaderboardRow, ScoreEntry } from '../src/types';

function makeTs(ms: number) {
  return {
    seconds: Math.floor(ms / 1000),
    nanoseconds: (ms % 1000) * 1_000_000,
    toMillis: () => ms,
    toDate: () => new Date(ms),
    isEqual: (other: { toMillis?: () => number }) => other?.toMillis?.() === ms,
    valueOf: () => String(ms),
    toJSON: () => ({ seconds: Math.floor(ms / 1000), nanoseconds: (ms % 1000) * 1_000_000 }),
  } as unknown as ScoreEntry['createdAt'];
}

function makeMember(id: string, name: string, avatarColor = '#0F2942'): BoardMember {
  return {
    id,
    boardId: 'team-main',
    name,
    role: 'Recruiter',
    avatarColor,
    linkedAccountId: `acc-${id}`,
    addedByAccountId: 'acc-admin',
    isShared: true,
    createdAt: makeTs(1_700_000_000_000),
    updatedAt: makeTs(1_700_000_000_000),
  };
}

function makeRow(
  member: BoardMember,
  totalPoints: number,
  todayPoints: number,
  entryCount: number,
  rank: number
): LeaderboardRow {
  return {
    member,
    totalPoints,
    todayPoints,
    entryCount,
    averagePoints: entryCount > 0 ? totalPoints / entryCount : 0,
    lastEntryAt: 0,
    rank,
    categoryTotals: {},
    dailyTotals: {},
  };
}

function makeEntry(
  id: string,
  member: BoardMember,
  metricName: string,
  totalPoints: number,
  ms: number,
  multiplier = 1
): ScoreEntry {
  return {
    id,
    boardId: 'team-main',
    memberId: member.id,
    memberName: member.name,
    metricId: metricName.toLowerCase().replace(/\s+/g, '-'),
    metricName,
    basePoints: multiplier > 0 ? totalPoints / multiplier : totalPoints,
    multiplier,
    totalPoints,
    note: '',
    submittedByAccountId: 'acc-admin',
    submittedByName: 'Admin',
    isShared: true,
    createdAt: makeTs(ms),
    updatedAt: makeTs(ms),
  };
}

test('computeProgressPct clamps values between 0 and 100 and handles zero/negative target', () => {
  assert.equal(computeProgressPct(0, 100), 0);
  assert.equal(computeProgressPct(-15, 100), 0);
  assert.equal(computeProgressPct(25, 100), 25);
  assert.equal(computeProgressPct(135, 100), 100);
  assert.equal(computeProgressPct(50, 0), 0);
  assert.equal(computeProgressPct(50, -10), 0);
  assert.equal(computeProgressPct(1, 3), 33);
});

test('getPodiumOrder returns [2nd, 1st, 3rd] and handles 0, 1, 2, 3+ members gracefully', () => {
  assert.deepEqual(getPodiumOrder([]), []);

  const one = getPodiumOrder(['A']);
  assert.equal(one.length, 3);
  assert.deepEqual(
    one.map((s) => ({ place: s.place, item: s.item })),
    [
      { place: 2, item: null },
      { place: 1, item: 'A' },
      { place: 3, item: null },
    ]
  );

  const two = getPodiumOrder(['A', 'B']);
  assert.deepEqual(
    two.map((s) => ({ place: s.place, item: s.item })),
    [
      { place: 2, item: 'B' },
      { place: 1, item: 'A' },
      { place: 3, item: null },
    ]
  );

  const three = getPodiumOrder(['A', 'B', 'C', 'D']);
  assert.deepEqual(
    three.map((s) => ({ place: s.place, item: s.item })),
    [
      { place: 2, item: 'B' },
      { place: 1, item: 'A' },
      { place: 3, item: 'C' },
    ]
  );
});

test('computeLeaderboardKpiStats computes totals, velocity, streak leader, and top source', () => {
  // Use a Wednesday noon local time so 3 consecutive working days are Mon, Tue, Wed
  const wed = new Date(2026, 11, 23, 12, 0, 0, 0).getTime();
  const tue = new Date(2026, 11, 22, 12, 0, 0, 0).getTime();
  const mon = new Date(2026, 11, 21, 12, 0, 0, 0).getTime();

  const alice = makeMember('m1', 'Alice Patel', '#0F2942');
  const bob = makeMember('m2', 'Bob Shah', '#C81E1E');
  const cara = makeMember('m3', 'Cara Mehta', '#059669');
  const members = [alice, bob, cara];

  const rows = [
    makeRow(alice, 120, 30, 4, 1),
    makeRow(bob, 90, 15, 3, 2),
    makeRow(cara, 0, 0, 0, 3),
  ];

  const entries: ScoreEntry[] = [
    // Alice: 3-day streak (Mon, Tue, Wed)
    makeEntry('e1', alice, 'Candidate Joined', 20, mon, 1),
    makeEntry('e2', alice, 'Interview Appeared', 10, tue, 2),
    makeEntry('e3', alice, 'Candidate Joined', 20, wed, 1),
    makeEntry('e4', alice, 'LinkedIn Candidate', 10, wed, 1),
    // Bob: 1-day streak (Wed only) + a deduction
    makeEntry('e5', bob, 'LinkedIn Candidate', 25, wed, 2),
    makeEntry('e6', bob, 'Exit Deduction', -10, wed, 1),
  ];

  const stats = computeLeaderboardKpiStats({
    rows,
    entries,
    members,
    dailyMemberTarget: 20,
    referenceMs: wed,
  });

  assert.equal(stats.teamTotalPoints, 210);
  assert.equal(stats.todayVelocityPoints, 45);
  assert.equal(stats.dailyTeamTarget, 60); // 20 * 3 members
  assert.equal(stats.velocityPct, 75);
  assert.equal(stats.activeContributors, 2);
  assert.equal(stats.totalMembers, 3);

  assert.ok(stats.streakLeader);
  assert.equal(stats.streakLeader.memberId, 'm1');
  assert.equal(stats.streakLeader.memberName, 'Alice Patel');
  assert.equal(stats.streakLeader.streakDays, 3);

  assert.ok(stats.topSource);
  assert.equal(stats.topSource.name, 'Candidate Joined');
  assert.equal(stats.topSource.totalPoints, 40);
  assert.equal(stats.topSource.count, 2);
  assert.equal(stats.topSource.sharePct, 47); // 40 / (40 + 35 + 10 = 85) = 47.05 -> 47

  assert.equal(stats.stageBreakdown.length, 3);
  assert.equal(stats.stageBreakdown[1].name, 'LinkedIn Candidate');
  assert.equal(stats.stageBreakdown[1].totalPoints, 35);
});

test('computeLeaderboardKpiStats handles empty state cleanly', () => {
  const stats = computeLeaderboardKpiStats({
    rows: [],
    entries: [],
    members: [],
    dailyMemberTarget: 15,
  });

  assert.equal(stats.teamTotalPoints, 0);
  assert.equal(stats.todayVelocityPoints, 0);
  assert.equal(stats.dailyTeamTarget, 15);
  assert.equal(stats.velocityPct, 0);
  assert.equal(stats.activeContributors, 0);
  assert.equal(stats.totalMembers, 0);
  assert.equal(stats.streakLeader, null);
  assert.equal(stats.topSource, null);
  assert.deepEqual(stats.stageBreakdown, []);
});
