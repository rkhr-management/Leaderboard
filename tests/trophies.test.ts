import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMonthlyHallOfFame } from '../src/utils/trophies';
import type { BoardMember, ScoreEntry } from '../src/types';

function makeMember(id: string, name: string): BoardMember {
  return {
    id,
    boardId: 'team-main',
    name,
    role: 'Recruiter',
    avatarColor: '#0F2942',
    addedByAccountId: 'acct-1',
    linkedAccountId: `acct-${id}`,
    isShared: true,
    createdAt: { toMillis: () => 1 } as BoardMember['createdAt'],
    updatedAt: { toMillis: () => 1 } as BoardMember['updatedAt'],
  };
}

function makeEntry(
  memberId: string,
  memberName: string,
  year: number,
  monthIndex: number,
  day: number,
  pts: number,
  metricName = 'Interview Conducted',
  metricId = 'stage-interview-conducted',
  multiplier = 1
): ScoreEntry {
  const ms = new Date(year, monthIndex, day, 12, 0, 0, 0).getTime();
  return {
    id: `e-${memberId}-${year}-${monthIndex + 1}-${day}-${metricId}`,
    boardId: 'team-main',
    memberId,
    memberName,
    metricId,
    metricName,
    basePoints: pts,
    multiplier,
    totalPoints: pts * multiplier,
    note: '',
    submittedByAccountId: 'acct-1',
    submittedByName: memberName,
    lastEditedByAccountId: 'acct-1',
    isShared: true,
    createdAt: { toMillis: () => ms } as ScoreEntry['createdAt'],
    updatedAt: { toMillis: () => ms } as ScoreEntry['updatedAt'],
  };
}

test('computeMonthlyHallOfFame returns completed months only with top 3 winners newest first', () => {
  const members = [
    makeMember('m1', 'Priya'),
    makeMember('m2', 'Rohan'),
    makeMember('m3', 'Meera'),
    makeMember('m4', 'Karan'),
  ];
  const entries = [
    // Oct 2026 (completed)
    makeEntry('m2', 'Rohan', 2026, 9, 5, 120),
    makeEntry('m1', 'Priya', 2026, 9, 6, 90),
    makeEntry('m3', 'Meera', 2026, 9, 7, 60),
    makeEntry('m4', 'Karan', 2026, 9, 8, 20),
    // Nov 2026 (completed)
    makeEntry('m1', 'Priya', 2026, 10, 4, 150),
    makeEntry('m3', 'Meera', 2026, 10, 5, 110),
    // Dec 2026 (current - excluded from Hall of Fame)
    makeEntry('m4', 'Karan', 2026, 11, 2, 200),
  ];

  const hall = computeMonthlyHallOfFame(members, entries, '2026-12');
  assert.equal(hall.length, 2);
  assert.equal(hall[0].monthKey, '2026-11');
  assert.deepEqual(
    hall[0].winners.map((w) => [w.place, w.memberId, w.totalPoints]),
    [
      [1, 'm1', 150],
      [2, 'm3', 110],
    ]
  );
  assert.equal(hall[1].monthKey, '2026-10');
  assert.equal(hall[1].winners.length, 3);
  assert.equal(hall[1].winners[0].memberId, 'm2');
});
