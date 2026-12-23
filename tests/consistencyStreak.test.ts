import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMemberStreak, isStreakHoliday } from '../src/utils/engagement';
import type { ScoreEntry } from '../src/types';

function makeEntry(memberId: string, year: number, monthIndex: number, day: number, pts = 10): ScoreEntry {
  const ms = new Date(year, monthIndex, day, 12, 0, 0, 0).getTime();
  return {
    id: `e-${year}-${monthIndex + 1}-${day}`,
    boardId: 'team-main',
    memberId,
    memberName: 'Priya',
    metricId: 'm1',
    metricName: 'Interview Conducted',
    basePoints: pts,
    multiplier: 1,
    totalPoints: pts,
    note: '',
    submittedByAccountId: 'acct-1',
    submittedByName: 'Priya',
    lastEditedByAccountId: 'acct-1',
    isShared: true,
    createdAt: { toMillis: () => ms } as ScoreEntry['createdAt'],
    updatedAt: { toMillis: () => ms } as ScoreEntry['updatedAt'],
  };
}

test('isStreakHoliday marks Sundays and 2nd/4th Saturdays only', () => {
  // May 2026 Saturdays: 2 (1st), 9 (2nd), 16 (3rd), 23 (4th), 30 (5th)
  assert.equal(isStreakHoliday(new Date(2026, 4, 2, 12)), false);  // 1st Sat
  assert.equal(isStreakHoliday(new Date(2026, 4, 9, 12)), true);   // 2nd Sat
  assert.equal(isStreakHoliday(new Date(2026, 4, 16, 12)), false); // 3rd Sat
  assert.equal(isStreakHoliday(new Date(2026, 4, 23, 12)), true);  // 4th Sat
  assert.equal(isStreakHoliday(new Date(2026, 4, 30, 12)), false); // 5th Sat
  assert.equal(isStreakHoliday(new Date(2026, 4, 10, 12)), true);  // Sunday
  assert.equal(isStreakHoliday(new Date(2026, 4, 11, 12)), false); // Monday
});

test('computeMemberStreak preserves streak across 2nd and 4th Saturday + Sunday holidays', () => {
  // Dec 2026: Fri 11, 2nd Sat 12 (holiday), Sun 13 (holiday), Mon 14
  const entries2nd = [
    makeEntry('m1', 2026, 11, 11, 20),
    makeEntry('m1', 2026, 11, 14, 15),
  ];
  assert.equal(
    computeMemberStreak('m1', entries2nd, new Date(2026, 11, 14, 15).getTime()),
    2
  );
  // Before logging on Mon Dec 14, Friday's streak is still alive
  assert.equal(
    computeMemberStreak('m1', [makeEntry('m1', 2026, 11, 11, 20)], new Date(2026, 11, 14, 9).getTime()),
    1
  );

  // Dec 2026: Fri 25, 4th Sat 26 (holiday), Sun 27 (holiday), Mon 28
  const entries4th = [
    makeEntry('m1', 2026, 11, 25, 20),
    makeEntry('m1', 2026, 11, 28, 15),
  ];
  assert.equal(
    computeMemberStreak('m1', entries4th, new Date(2026, 11, 28, 15).getTime()),
    2
  );
});

test('computeMemberStreak breaks streak when 1st or 3rd Saturday is missed', () => {
  // Dec 2026: Fri 4, 1st Sat 5 (working day, missed!), Sun 6 (holiday), Mon 7
  const entries1st = [
    makeEntry('m1', 2026, 11, 4, 20),
    makeEntry('m1', 2026, 11, 7, 15),
  ];
  assert.equal(
    computeMemberStreak('m1', entries1st, new Date(2026, 11, 7, 15).getTime()),
    1
  );

  // Dec 2026: Fri 18, 3rd Sat 19 (working day, missed!), Sun 20 (holiday), Mon 21
  const entries3rd = [
    makeEntry('m1', 2026, 11, 18, 20),
    makeEntry('m1', 2026, 11, 21, 15),
  ];
  assert.equal(
    computeMemberStreak('m1', entries3rd, new Date(2026, 11, 21, 15).getTime()),
    1
  );
});
