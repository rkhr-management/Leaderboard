import test from 'node:test';
import assert from 'node:assert/strict';
import type { Timestamp } from 'firebase/firestore';
import type {
  BoardMember,
  CarryForwardEntry,
  CarryForwardHoliday,
  CarryForwardMember,
  WorkspaceProfile,
} from '../src/types';
import {
  buildCarryForwardCsv,
  buildWhatsAppDailySummary,
  buildWhatsAppMissingDatesSummary,
  computeCarryForwardSheet,
  computeLiveTodaySummary,
  DEC_2026_SEED_COLUMNS,
  DEC_2026_SEED_ROWS,
  detectMissedWorkingDays,
  findMissingTeamMembersForCarryForward,
  findOrphanedCarryForwardColumns,
  getMissingPastWorkingDatesSummary,
  resolveConfig,
  resolveVisibleCarryForwardMembers,
} from '../src/utils/carryForward';

const mockTs = { toMillis: () => 0 } as unknown as Timestamp;

function makeMember(overrides: Partial<CarryForwardMember> & { columnId: string; displayName: string }): CarryForwardMember {
  return {
    columnId: overrides.columnId,
    boardId: 'team-main',
    displayName: overrides.displayName,
    matchKey: overrides.displayName.toLowerCase(),
    linkedAccountId: overrides.linkedAccountId ?? '',
    sortOrder: overrides.sortOrder ?? 1,
    trackingStartDate: overrides.trackingStartDate ?? '2026-12-01',
    scheduleMode: overrides.scheduleMode ?? 'full',
    customDailyTarget: overrides.customDailyTarget ?? -1,
    tempHalfDayRanges: overrides.tempHalfDayRanges ?? [],
    updatedByAccountId: 'acct-admin',
    isShared: true,
    createdAt: mockTs,
    updatedAt: mockTs,
  };
}

function makeBoardMember(overrides: {
  id?: string;
  name: string;
  linkedAccountId?: string;
  isAdmin?: boolean;
}): BoardMember {
  const aid = overrides.linkedAccountId ?? '';
  return {
    id: overrides.id ?? (aid ? `member-${aid}` : `member-${overrides.name.toLowerCase()}`),
    boardId: 'team-main',
    name: overrides.name,
    role: 'Recruiter',
    avatarColor: '#0F2942',
    addedByAccountId: 'acct-admin',
    linkedAccountId: aid,
    isAdmin: overrides.isAdmin,
    isShared: true,
    createdAt: mockTs,
    updatedAt: mockTs,
  };
}

function makeEntry(overrides: Partial<CarryForwardEntry> & { dateKey: string; columnId: string }): CarryForwardEntry {
  return {
    entryId: `${overrides.dateKey}__${overrides.columnId}`,
    boardId: 'team-main',
    dateKey: overrides.dateKey,
    columnId: overrides.columnId,
    status: overrides.status ?? 'logged',
    dayMode: overrides.dayMode ?? 'auto',
    doneCount: overrides.doneCount ?? 0,
    targetOverride: overrides.targetOverride ?? -1,
    highlighted: overrides.highlighted ?? false,
    source: overrides.source ?? 'manual',
    note: overrides.note ?? '',
    updatedByAccountId: 'acct-admin',
    isShared: true,
    createdAt: mockTs,
    updatedAt: mockTs,
  };
}

test('computeCarryForwardSheet computes daily shortfall matching Excel screenshot (not compounding)', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal' });
  const entries = [
    makeEntry({ dateKey: '2026-12-01', columnId: 'cf-brijal', doneCount: 0 }),
    makeEntry({ dateKey: '2026-12-02', columnId: 'cf-brijal', doneCount: 4 }),
    makeEntry({ dateKey: '2026-12-03', columnId: 'cf-brijal', doneCount: 1 }),
    makeEntry({ dateKey: '2026-12-04', columnId: 'cf-brijal', doneCount: 6 }),
    makeEntry({ dateKey: '2026-12-05', columnId: 'cf-brijal', doneCount: 2 }),
  ];

  const result = computeCarryForwardSheet({
    year: 2026,
    monthFilter: 12,
    columns: [brijal],
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    todayDateKey: '2026-12-22',
  });

  const byDate = new Map(result.rows.map((r) => [r.dateKey, r]));
  assert.equal(byDate.get('2026-12-01')?.cellsByColumnId['cf-brijal'].carryForwardDisplay, '6');
  assert.equal(byDate.get('2026-12-02')?.cellsByColumnId['cf-brijal'].carryForwardDisplay, '2');
  assert.equal(byDate.get('2026-12-03')?.cellsByColumnId['cf-brijal'].carryForwardDisplay, '5');
  assert.equal(byDate.get('2026-12-04')?.cellsByColumnId['cf-brijal'].carryForwardDisplay, '0');
  assert.equal(byDate.get('2026-12-05')?.cellsByColumnId['cf-brijal'].carryForwardDisplay, '4');
  assert.equal(byDate.get('2026-12-06')?.isHoliday, true);
  assert.equal(byDate.get('2026-12-06')?.holidayLabel, 'Sunday');
  assert.equal(byDate.get('2026-12-12')?.isHoliday, true);
  assert.equal(byDate.get('2026-12-12')?.holidayLabel, 'Saturday');

  const summary = result.summariesByColumnId['cf-brijal'];
  assert.equal(summary.totalDone, 13);
  assert.equal(summary.totalShortfall, 17);
});

test('leave target defaults to 0 (L | L) and honors admin changes to 3 or 6', () => {
  const shiv = makeMember({ columnId: 'cf-shiv', displayName: 'Shiv' });
  const entries = [makeEntry({ dateKey: '2026-12-01', columnId: 'cf-shiv', status: 'leave' })];

  const defaultRun = computeCarryForwardSheet({
    year: 2026,
    monthFilter: 12,
    columns: [shiv],
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    todayDateKey: '2026-12-05',
  });
  const dec1Default = defaultRun.rows[0].cellsByColumnId['cf-shiv'];
  assert.equal(dec1Default.doneDisplay, 'L');
  assert.equal(dec1Default.carryForwardDisplay, 'L');
  assert.equal(dec1Default.dailyShortfall, 0);

  const threeRun = computeCarryForwardSheet({
    year: 2026,
    monthFilter: 12,
    columns: [shiv],
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 3, trackingStartDate: '2026-12-01' },
    todayDateKey: '2026-12-05',
  });
  assert.equal(threeRun.rows[0].cellsByColumnId['cf-shiv'].carryForwardDisplay, '3');
  assert.equal(threeRun.summariesByColumnId['cf-shiv'].totalShortfall, 3);
});

test('layered schedule handles permanent half day, temporary half day range, and single-day override', () => {
  const permHalf = makeMember({ columnId: 'cf-zarna', displayName: 'Zarna', scheduleMode: 'half' });
  const tempRange = makeMember({
    columnId: 'cf-mittal',
    displayName: 'Mittal',
    scheduleMode: 'full',
    tempHalfDayRanges: [{ startDate: '2026-12-04', endDate: '2026-12-05', note: 'Exam leave' }],
  });

  const entries = [
    makeEntry({ dateKey: '2026-12-01', columnId: 'cf-zarna', doneCount: 1 }),
    makeEntry({ dateKey: '2026-12-03', columnId: 'cf-mittal', doneCount: 2 }),
    makeEntry({ dateKey: '2026-12-04', columnId: 'cf-mittal', doneCount: 2 }),
    makeEntry({
      dateKey: '2026-12-05',
      columnId: 'cf-mittal',
      doneCount: 2,
      dayMode: 'full',
      targetOverride: 6,
    }),
  ];

  const result = computeCarryForwardSheet({
    year: 2026,
    monthFilter: 12,
    columns: [permHalf, tempRange],
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    todayDateKey: '2026-12-10',
  });

  const byDate = new Map(result.rows.map((r) => [r.dateKey, r]));
  // Permanent half day: target 3, done 1 -> CF 2
  assert.equal(byDate.get('2026-12-01')?.cellsByColumnId['cf-zarna'].effectiveTarget, 3);
  assert.equal(byDate.get('2026-12-01')?.cellsByColumnId['cf-zarna'].carryForwardDisplay, '2');

  // Outside temp range -> full day target 6, done 2 -> CF 4
  assert.equal(byDate.get('2026-12-03')?.cellsByColumnId['cf-mittal'].effectiveTarget, 6);
  assert.equal(byDate.get('2026-12-03')?.cellsByColumnId['cf-mittal'].carryForwardDisplay, '4');

  // Inside temp range -> half day target 3, done 2 -> CF 1
  assert.equal(byDate.get('2026-12-04')?.cellsByColumnId['cf-mittal'].effectiveTarget, 3);
  assert.equal(byDate.get('2026-12-04')?.cellsByColumnId['cf-mittal'].carryForwardDisplay, '1');
  assert.equal(byDate.get('2026-12-04')?.cellsByColumnId['cf-mittal'].highlighted, true);

  // Explicit single-day override beats temp range -> target 6, done 2 -> CF 4
  assert.equal(byDate.get('2026-12-05')?.cellsByColumnId['cf-mittal'].effectiveTarget, 6);
  assert.equal(byDate.get('2026-12-05')?.cellsByColumnId['cf-mittal'].carryForwardDisplay, '4');
});

test('computeLiveTodaySummary aggregates live actual CVs vs effective team target today', () => {
  const fullCol = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-1' });
  const halfCol = makeMember({
    columnId: 'cf-zarna',
    displayName: 'Zarna',
    scheduleMode: 'half',
    linkedAccountId: 'acct-2',
  });
  const leaveCol = makeMember({ columnId: 'cf-jeel', displayName: 'Jeel', linkedAccountId: 'acct-3' });
  const pendingCol = makeMember({ columnId: 'cf-shiv', displayName: 'Shiv', linkedAccountId: 'acct-4' });

  const visible = [fullCol, halfCol, leaveCol, pendingCol].map((c) => ({
    column: c,
    resolvedAccountId: c.linkedAccountId,
    isAccountJoined: true,
  }));

  const entries = [
    makeEntry({ dateKey: '2026-12-22', columnId: 'cf-brijal', doneCount: 6 }),
    makeEntry({ dateKey: '2026-12-22', columnId: 'cf-zarna', doneCount: 2 }),
    makeEntry({ dateKey: '2026-12-22', columnId: 'cf-jeel', status: 'leave' }),
  ];

  const live = computeLiveTodaySummary({
    todayDateKey: '2026-12-22',
    visibleColumns: visible,
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
  });

  // Team target = 6 (Brijal) + 3 (Zarna HD) + 0 (Jeel Leave) + 6 (Shiv pending) = 15
  assert.equal(live.isHoliday, false);
  assert.equal(live.teamTarget, 15);
  assert.equal(live.teamActual, 8);
  assert.equal(live.remaining, 7);
  assert.equal(live.completionPct, 53);
  assert.equal(live.counts.leave, 1);
  assert.equal(live.counts.halfDay, 1);
  assert.equal(live.counts.fullDay, 2);
  assert.equal(live.counts.logged, 2);
  assert.equal(live.counts.pending, 1);
  assert.equal(live.counts.met, 1);

  // Holiday check (Sunday Dec 20)
  const sunday = computeLiveTodaySummary({
    todayDateKey: '2026-12-20',
    visibleColumns: visible,
    entries: [],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
  });
  assert.equal(sunday.isHoliday, true);
  assert.equal(sunday.teamTarget, 0);
});

test('detectMissedWorkingDays skips Sundays and 2nd/4th Saturdays and already logged dates', () => {
  const shiv = makeMember({
    columnId: 'cf-shiv',
    displayName: 'Shiv',
    trackingStartDate: '2026-12-11',
  });
  const entries = [
    makeEntry({ dateKey: '2026-12-11', columnId: 'cf-shiv', doneCount: 3 }),
    makeEntry({ dateKey: '2026-12-14', columnId: 'cf-shiv', doneCount: 1 }),
  ];

  // Range checked: Dec 11 to Dec 16 (today = Dec 17)
  // Dec 11 logged, Dec 12 Sat (2nd holiday), Dec 13 Sun (holiday), Dec 14 logged -> missed: Dec 15, Dec 16
  const missed = detectMissedWorkingDays({
    member: shiv,
    entries,
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    todayDateKey: '2026-12-17',
  });

  assert.deepEqual(
    missed.map((m) => m.dateKey),
    ['2026-12-15', '2026-12-16']
  );
});

test('resolveVisibleCarryForwardMembers blocks logged-out viewers, hides off-board/deleted accounts, keeps unjoined for admins, and restricts teammates to their own column', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-b' });
  const jeel = makeMember({ columnId: 'cf-jeel', displayName: 'Jeel', linkedAccountId: 'acct-j' });
  const unjoined = makeMember({ columnId: 'cf-darshana', displayName: 'Darshana', linkedAccountId: '' });
  const removedGopal = makeMember({ columnId: 'cf-acct-gopal', displayName: 'gopal tiwari', linkedAccountId: 'acct-gopal' });
  const deletedDemo = makeMember({ columnId: 'cf-acct-demo', displayName: 'rohan-demo', linkedAccountId: 'acct-demo' });

  const activeBoardMembers = [
    makeBoardMember({ name: 'Brijal Shah', linkedAccountId: 'acct-b' }),
    makeBoardMember({ name: 'Jeel Bosamiya', linkedAccountId: 'acct-j' }),
  ];

  const allCols = [brijal, jeel, unjoined, removedGopal, deletedDemo];

  const loggedOutView = resolveVisibleCarryForwardMembers({
    members: allCols,
    workspaceProfiles: [],
    boardMembers: activeBoardMembers,
    isAdmin: false,
    currentAccountId: null,
  });
  assert.equal(loggedOutView.length, 0);

  const adminView = resolveVisibleCarryForwardMembers({
    members: allCols,
    workspaceProfiles: [],
    boardMembers: activeBoardMembers,
    isAdmin: true,
    currentAccountId: 'acct-admin',
  });
  assert.deepEqual(
    adminView.map((v) => v.column.columnId),
    ['cf-brijal', 'cf-darshana', 'cf-jeel']
  );

  const teammateView = resolveVisibleCarryForwardMembers({
    members: allCols,
    workspaceProfiles: [],
    boardMembers: activeBoardMembers,
    isAdmin: false,
    currentAccountId: 'acct-b',
  });
  assert.equal(teammateView.length, 1);
  assert.equal(teammateView[0].column.columnId, 'cf-brijal');

  const removedTeammateView = resolveVisibleCarryForwardMembers({
    members: allCols,
    workspaceProfiles: [],
    boardMembers: activeBoardMembers,
    isAdmin: false,
    currentAccountId: 'acct-gopal',
  });
  assert.equal(removedTeammateView.length, 0);
});

test('custom holidays zero out targets, show custom label, and skip missed-day check-in prompts', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-b' });
  const christmas: CarryForwardHoliday = {
    dateKey: '2026-12-25',
    boardId: 'team-main',
    label: 'Christmas',
    updatedByAccountId: 'acct-admin',
    isShared: true,
    createdAt: mockTs,
    updatedAt: mockTs,
  };

  const sheet = computeCarryForwardSheet({
    year: 2026,
    monthFilter: 12,
    columns: [brijal],
    entries: [],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-22' },
    customHolidays: [christmas],
    todayDateKey: '2026-12-25',
  });
  const dec25 = sheet.rows.find((r) => r.dateKey === '2026-12-25');
  assert.equal(dec25?.isHoliday, true);
  assert.equal(dec25?.isCustomHoliday, true);
  assert.equal(dec25?.holidayLabel, 'Christmas');

  const live = computeLiveTodaySummary({
    todayDateKey: '2026-12-25',
    visibleColumns: [{ column: brijal, resolvedAccountId: 'acct-b', isAccountJoined: true }],
    entries: [],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    customHolidays: [christmas],
  });
  assert.equal(live.isHoliday, true);
  assert.equal(live.holidayLabel, 'Christmas');
  assert.equal(live.teamTarget, 0);

  const missed = detectMissedWorkingDays({
    member: { ...brijal, trackingStartDate: '2026-12-23' },
    entries: [],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
    customHolidays: [christmas],
    todayDateKey: '2026-12-26',
  });
  assert.deepEqual(
    missed.map((m) => m.dateKey),
    ['2026-12-23', '2026-12-24']
  );

  const gaps = getMissingPastWorkingDatesSummary({
    entries: [makeEntry({ dateKey: '2026-12-22', columnId: 'cf-brijal', doneCount: 4 })],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-22' },
    customHolidays: [christmas],
    todayDateKey: '2026-12-26',
  });
  assert.deepEqual(gaps, ['2026-12-23', '2026-12-24']);
});

test('findMissingTeamMembersForCarryForward only scans active boardMembers, ignores off-board profiles, and skips admins', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-b' });
  const profiles: WorkspaceProfile[] = [
    {
      accountId: 'acct-b',
      name: 'Brijal',
      department: 'Recruitment',
      hasPassword: true,
      isAdmin: false,
      isShared: true,
      createdAt: mockTs,
      updatedAt: mockTs,
    },
    {
      accountId: 'acct-gopal-offboard',
      name: 'Gopal',
      department: 'Recruitment',
      hasPassword: true,
      isAdmin: false,
      isShared: true,
      createdAt: mockTs,
      updatedAt: mockTs,
    },
    {
      accountId: 'acct-co-admin',
      name: 'HR Admin',
      department: 'Leadership',
      hasPassword: true,
      isAdmin: true,
      isShared: true,
      createdAt: mockTs,
      updatedAt: mockTs,
    },
  ];
  const boardMembers = [
    makeBoardMember({ name: 'Brijal', linkedAccountId: 'acct-b' }),
    makeBoardMember({ name: 'New Hire', linkedAccountId: 'acct-new' }),
    makeBoardMember({ name: 'HR Admin', linkedAccountId: 'acct-co-admin' }),
  ];
  const missing = findMissingTeamMembersForCarryForward({
    cfMembers: [brijal],
    workspaceProfiles: profiles,
    boardMembers,
  });
  assert.deepEqual(
    missing.map((m) => m.displayName),
    ['New Hire']
  );
});

test('findOrphanedCarryForwardColumns flags only linked off-board/deleted columns and never unjoined preloaded teammates', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-b' });
  const unjoinedDarshana = makeMember({ columnId: 'cf-darshana', displayName: 'Darshana', linkedAccountId: '' });
  const offBoardGopal = makeMember({ columnId: 'cf-acct-gopal', displayName: 'gopal tiwari', linkedAccountId: 'acct-gopal' });
  const deletedDemo = makeMember({ columnId: 'cf-acct-demo', displayName: 'rohan-demo', linkedAccountId: 'acct-demo' });

  const boardMembers = [makeBoardMember({ name: 'Brijal Shah', linkedAccountId: 'acct-b' })];

  const orphaned = findOrphanedCarryForwardColumns({
    cfMembers: [brijal, unjoinedDarshana, offBoardGopal, deletedDemo],
    boardMembers,
  });
  assert.deepEqual(
    orphaned.map((c) => c.columnId),
    ['cf-acct-gopal', 'cf-acct-demo']
  );
});

test('DEC_2026_SEED_ROWS covers all 9 teammates, 18 working rows, and exports clean CSV', () => {
  assert.equal(DEC_2026_SEED_COLUMNS.length, 9);
  assert.equal(DEC_2026_SEED_ROWS.length, 18);

  const cols = DEC_2026_SEED_COLUMNS.map((c) =>
    makeMember({
      columnId: c.columnId,
      displayName: c.displayName,
      sortOrder: c.sortOrder,
      scheduleMode: c.scheduleMode,
    })
  );
  const csv = buildCarryForwardCsv({
    columns: cols,
    rows: [
      {
        dateKey: '2026-12-01',
        dateLabel: '1-Dec-26',
        isHoliday: false,
        holidayLabel: null,
        isCustomHoliday: false,
        cellsByColumnId: {
          'cf-brijal': {
            columnId: 'cf-brijal',
            dateKey: '2026-12-01',
            entry: null,
            status: 'logged',
            schedule: { kind: 'full', target: 6, isTempHalfDay: false, isHalfDay: false, label: 'Full Day' },
            doneDisplay: '0',
            carryForwardDisplay: '6',
            doneValue: 0,
            effectiveTarget: 6,
            dailyShortfall: 6,
            highlighted: false,
          },
        },
      },
    ],
  });
  assert.match(csv, /^Date,Brijal,Carry forward Brijal/);
  assert.match(csv, /1-Dec-26,0,6/);
});

test('resolveConfig defaults leaveCheckInEnabled to true, fixes legacy leaveTarget 6 to 0, and respects saved values', () => {
  assert.equal(resolveConfig(null).leaveCheckInEnabled, true);
  assert.equal(resolveConfig({}).leaveCheckInEnabled, true);
  assert.equal(resolveConfig({ leaveCheckInEnabled: false }).leaveCheckInEnabled, false);
  assert.equal(resolveConfig({ leaveCheckInEnabled: true }).leaveCheckInEnabled, true);

  // Legacy doc carrying carryOverYearEnd with old default leaveTarget: 6 -> 0
  const legacyResolved = resolveConfig({
    fullDayTarget: 6,
    leaveTarget: 6,
    carryOverYearEnd: true,
  });
  assert.equal(legacyResolved.leaveTarget, 0);
  assert.equal(legacyResolved.halfDayTarget, 3);

  // Intentional non-legacy admin setting -> preserved
  assert.equal(resolveConfig({ fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 6 }).leaveTarget, 6);
  assert.equal(resolveConfig({ fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0 }).leaveTarget, 0);
});

test('buildWhatsAppDailySummary and buildWhatsAppMissingDatesSummary format crisp messages', () => {
  const brijal = makeMember({ columnId: 'cf-brijal', displayName: 'Brijal', linkedAccountId: 'acct-b' });
  const zarna = makeMember({ columnId: 'cf-zarna', displayName: 'Zarna', scheduleMode: 'half', linkedAccountId: 'acct-z' });
  const jeel = makeMember({ columnId: 'cf-jeel', displayName: 'Jeel', linkedAccountId: 'acct-j' });
  const shiv = makeMember({ columnId: 'cf-shiv', displayName: 'Shiv', linkedAccountId: 'acct-s' });

  const visible = [brijal, zarna, jeel, shiv].map((c) => ({
    column: c,
    resolvedAccountId: c.linkedAccountId,
    isAccountJoined: true,
  }));

  const live = computeLiveTodaySummary({
    todayDateKey: '2026-12-22',
    visibleColumns: visible,
    entries: [
      makeEntry({ dateKey: '2026-12-22', columnId: 'cf-brijal', doneCount: 6 }),
      makeEntry({ dateKey: '2026-12-22', columnId: 'cf-zarna', doneCount: 2 }),
      makeEntry({ dateKey: '2026-12-22', columnId: 'cf-jeel', status: 'leave' }),
    ],
    settings: { fullDayTarget: 6, halfDayTarget: 3, leaveTarget: 0, trackingStartDate: '2026-12-01' },
  });

  const dailyText = buildWhatsAppDailySummary(live);
  assert.match(dailyText, /\*RK HR Daily CV Update/);
  assert.match(dailyText, /\*8 \/ 15 CVs\*/);
  assert.match(dailyText, /\*Pending update \(1\):\*/);
  assert.match(dailyText, /- Shiv: 0\/6 CVs/);
  assert.match(dailyText, /\*In progress \(1\):\*/);
  assert.match(dailyText, /- Zarna: 2\/3 CVs \(1 left\)/);
  assert.match(dailyText, /\*Target met \(1\):\* Brijal \(6\/6\)/);
  assert.match(dailyText, /\*On Leave \(1\):\* Jeel/);

  const missingText = buildWhatsAppMissingDatesSummary(['2026-12-23', '2026-12-24']);
  assert.match(missingText, /23-Dec-26, 24-Dec-26/);
  assert.equal(buildWhatsAppMissingDatesSummary([]), '');
});
