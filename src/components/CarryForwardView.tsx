import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  CalendarOff,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  EyeOff,
  Flame,
  ListChecks,
  Lock,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  Settings2,
  Target,
  Trash2,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AccountSession,
  BoardMember,
  CarryForwardAlert,
  CarryForwardDayMode,
  CarryForwardEntry,
  CarryForwardEntryStatus,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardScheduleMode,
  CarryForwardSettings,
  TempHalfDayRange,
  VALIDATION_LIMITS,
  WorkspaceProfile,
} from '../types';
import {
  buildCarryForwardCsv,
  buildCopyPreviousDayDraft,
  buildCustomHolidayMap,
  buildMatchTargetDraft,
  buildQuickPresets,
  buildWhatsAppDailySummary,
  buildWhatsAppMissingDatesSummary,
  computeCarryForwardSheet,
  computeDayFillProgress,
  computeFillDateImpactPreview,
  computeLiveTodaySummary,
  ComputedSheetRow,
  DEFAULT_CARRY_FORWARD_CONFIG,
  FillDateDraftValue,
  findMissingTeamMembersForCarryForward,
  findNextEditableCell,
  formatReadableDate,
  formatShortSheetDate,
  getHolidayInfo,
  getMissingPastWorkingDatesSummary,
  MatrixCellCoords,
  MatrixNavDirection,
  parseDateKeyLocal,
  popUndoSnapshot,
  pushUndoSnapshot,
  resolveConfig,
  resolveDayTarget,
  resolveVisibleCarryForwardMembers,
  toLocalDateKey,
  VisibleCarryForwardColumn,
} from '../utils/carryForward';
import { playScoreFeedback } from '../utils/feedback';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import { AnimatedNumber } from './AnimatedNumber';

interface CarryForwardViewProps {
  boardId: string;
  session: AccountSession | null;
  isAdmin: boolean;
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  settings: CarryForwardSettings | null;
  members: CarryForwardMember[];
  entries: CarryForwardEntry[];
  alerts: CarryForwardAlert[];
  holidays: CarryForwardHoliday[];
  loaded: boolean;
  seeding: boolean;
  seedError: string | null;
  onRetrySeed?: () => void;
  onRequestSignIn: () => void;
  onSaveSettings: (params: {
    fullDayTarget: number;
    halfDayTarget: number;
    leaveTarget: number;
    trackingStartDate: string;
    leaveCheckInEnabled?: boolean;
  }) => Promise<void>;
  onToggleLeaveCheckIn: (enabled: boolean) => Promise<void>;
  onAddColumn: (params: {
    displayName: string;
    linkedAccountId?: string;
    sortOrder: number;
    trackingStartDate?: string;
    scheduleMode?: CarryForwardScheduleMode;
    customDailyTarget?: number;
  }) => Promise<void>;
  onUpdateColumn: (params: {
    columnId: string;
    displayName?: string;
    linkedAccountId?: string;
    sortOrder?: number;
    trackingStartDate?: string;
    scheduleMode?: CarryForwardScheduleMode;
    customDailyTarget?: number;
    tempHalfDayRanges?: TempHalfDayRange[];
  }) => Promise<void>;
  onDeleteColumn: (columnId: string) => Promise<void>;
  onSaveCell: (params: {
    columnId: string;
    dateKey: string;
    status: CarryForwardEntryStatus;
    dayMode: CarryForwardDayMode;
    doneCount: number;
    note: string;
    targetOverride?: number;
    highlighted?: boolean;
  }) => Promise<void>;
  onSaveDateBatch: (params: {
    dateKey: string;
    items: Array<{
      columnId: string;
      status: CarryForwardEntryStatus;
      dayMode: CarryForwardDayMode;
      doneCount: number;
      note?: string;
    }>;
  }) => Promise<number>;
  onClearCell: (params: { columnId: string; dateKey: string }) => Promise<void>;
  onMarkAlertRead: (alertId: string) => Promise<void>;
  onMarkAllAlertsRead: (alertIds: string[]) => Promise<void>;
  onSaveHoliday: (params: { dateKey: string; label: string }) => Promise<void>;
  onDeleteHoliday: (dateKey: string) => Promise<void>;
  onSyncTeamMembers: () => Promise<number>;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  sheetUrl?: string;
}

interface EditorTarget {
  columnId: string;
  displayName: string;
  dateKey: string;
}

type CellFlashKind = 'emerald' | 'gold' | 'shortfall' | 'neutral';

interface CellSavePayload {
  status: CarryForwardEntryStatus;
  dayMode: CarryForwardDayMode;
  doneCount: number;
  note: string;
  targetOverride?: number;
  highlighted?: boolean;
}

type UndoAction =
  | {
      kind: 'cell';
      label: string;
      columnId: string;
      dateKey: string;
      prevEntry: CarryForwardEntry | null;
      nextEntry: CellSavePayload | null;
    }
  | {
      kind: 'batch';
      label: string;
      dateKey: string;
      changes: Array<{
        columnId: string;
        prevEntry: CarryForwardEntry | null;
        nextItem: {
          columnId: string;
          status: CarryForwardEntryStatus;
          dayMode: CarryForwardDayMode;
          doneCount: number;
          note?: string;
        };
      }>;
    };

interface ToastState {
  id: number;
  type: 'ok' | 'err' | 'celebrate';
  text: string;
  undoAction?: boolean;
  copyWaDateKey?: string;
}

const UNDO_STACK_MAX = 20;

const isFillDraftDirty = (
  status: CarryForwardEntryStatus,
  doneStr: string
): boolean => status === 'leave' || doneStr.trim() !== '';

const MONTH_OPTIONS = [
  { value: 'all' as const, label: 'All Months' },
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

type AdminPanel = 'none' | 'alerts' | 'holidays' | 'settings' | 'columns';

export const CarryForwardView: React.FC<CarryForwardViewProps> = ({
  session,
  isAdmin,
  workspaceProfiles,
  boardMembers,
  settings,
  members,
  entries,
  alerts,
  holidays,
  loaded,
  seeding,
  seedError,
  onRetrySeed,
  onRequestSignIn,
  onSaveSettings,
  onToggleLeaveCheckIn,
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  onSaveCell,
  onSaveDateBatch,
  onClearCell,
  onMarkAlertRead,
  onMarkAllAlertsRead,
  onSaveHoliday,
  onDeleteHoliday,
  onSyncTeamMembers,
  soundEnabled = false,
  onToggleSound,
  sheetUrl,
}) => {
  const todayDateKey = useMemo(() => toLocalDateKey(new Date()), []);
  const nowDate = useMemo(() => new Date(), []);
  const defaultYear = nowDate.getFullYear() >= 2026 ? nowDate.getFullYear() : 2026;
  const defaultMonth = nowDate.getMonth() + 1;

  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(defaultMonth);
  const [mobileColumnId, setMobileColumnId] = useState<string>('');
  const [adminPanel, setAdminPanel] = useState<AdminPanel>('none');
  const [feedback, setFeedback] = useState<ToastState | null>(null);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  const [redoStack, setRedoStack] = useState<UndoAction[]>([]);
  const [undoBusy, setUndoBusy] = useState(false);
  const [sessionCombo, setSessionCombo] = useState(0);
  const [cellFlashMap, setCellFlashMap] = useState<
    Record<string, { kind: CellFlashKind; seq: number }>
  >({});
  const [activeMatrixCell, setActiveMatrixCell] = useState<MatrixCellCoords | null>(null);

  const toastIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const dailyWaTimerRef = useRef<number | null>(null);
  const missingWaTimerRef = useRef<number | null>(null);
  const flashTimersRef = useRef<Record<string, number>>({});
  const desktopMatrixRef = useRef<HTMLDivElement | null>(null);
  const editorDoneInputRef = useRef<HTMLInputElement | null>(null);
  const editorPrefillModeRef = useRef<'select' | 'end'>('select');
  const fillInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const fillAutoFocusKeyRef = useRef<string | null>(null);
  const pendingDoneRef = useRef<Map<string, { value: number; seq: number }>>(new Map());
  const pendingDoneSeqRef = useRef(0);
  const undoActionRef = useRef<{ runUndo: () => Promise<void>; runRedo: () => Promise<void> }>({
    runUndo: async () => {},
    runRedo: async () => {},
  });

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (dailyWaTimerRef.current !== null) window.clearTimeout(dailyWaTimerRef.current);
      if (missingWaTimerRef.current !== null) window.clearTimeout(missingWaTimerRef.current);
      for (const id of Object.values(flashTimersRef.current)) {
        window.clearTimeout(id);
      }
      flashTimersRef.current = {};
    };
  }, []);

  // Target rules form state
  const config = useMemo(() => resolveConfig(settings), [settings]);
  const [fullTargetDraft, setFullTargetDraft] = useState<string>(String(config.fullDayTarget));
  const [halfTargetDraft, setHalfTargetDraft] = useState<string>(String(config.halfDayTarget));
  const [leaveTargetDraft, setLeaveTargetDraft] = useState<string>(String(config.leaveTarget));
  const [startDateDraft, setStartDateDraft] = useState<string>(config.trackingStartDate);
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingCheckIn, setTogglingCheckIn] = useState(false);

  // Column add form state
  const [newColName, setNewColName] = useState('');
  const [newColAccountId, setNewColAccountId] = useState('');
  const [newColSchedule, setNewColSchedule] = useState<CarryForwardScheduleMode>('full');
  const [newColStartDate, setNewColStartDate] = useState(config.trackingStartDate);
  const [addingCol, setAddingCol] = useState(false);
  const [pendingDeleteColId, setPendingDeleteColId] = useState<string | null>(null);
  const [rangeDraftByCol, setRangeDraftByCol] = useState<
    Record<string, { startDate: string; endDate: string; note: string }>
  >({});

  // Cell editor state
  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null);
  const [editStatus, setEditStatus] = useState<CarryForwardEntryStatus>('logged');
  const [editDayMode, setEditDayMode] = useState<CarryForwardDayMode>('auto');
  const [editDoneStr, setEditDoneStr] = useState<string>('0');
  const [editNote, setEditNote] = useState<string>('');
  const [editTargetOverrideStr, setEditTargetOverrideStr] = useState<string>('');
  const [editHighlighted, setEditHighlighted] = useState<boolean>(false);
  const [savingCell, setSavingCell] = useState(false);

  // Holiday form state
  const [holidayDateDraft, setHolidayDateDraft] = useState<string>(todayDateKey);
  const [holidayLabelDraft, setHolidayLabelDraft] = useState<string>(
    todayDateKey.endsWith('-12-25') ? 'Christmas' : 'Company Holiday'
  );
  const [savingHoliday, setSavingHoliday] = useState(false);
  const [syncingTeam, setSyncingTeam] = useState(false);

  // WhatsApp copy confirmation states
  const [copiedDailyWa, setCopiedDailyWa] = useState(false);
  const [copiedMissingWa, setCopiedMissingWa] = useState(false);

  // Quick Log Today bar state
  const [quickColId, setQuickColId] = useState<string>('');
  const [quickDoneStr, setQuickDoneStr] = useState<string>('');
  const [quickStatus, setQuickStatus] = useState<CarryForwardEntryStatus>('logged');
  const [savingQuick, setSavingQuick] = useState(false);

  // Admin One-Click Fill Date row modal state
  const [fillDateKey, setFillDateKey] = useState<string | null>(null);
  const [fillRows, setFillRows] = useState<
    Record<
      string,
      {
        status: CarryForwardEntryStatus;
        dayMode: CarryForwardDayMode;
        doneStr: string;
        dirty: boolean;
      }
    >
  >({});
  const [savingFillDate, setSavingFillDate] = useState(false);

  // Leaderboard-style Month & Year picker popover state
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const monthPickerRef = useRef<HTMLDivElement | null>(null);

  // Date-steppable Daily CV Pulse (defaults to today)
  const [pulseDateKey, setPulseDateKey] = useState<string>(todayDateKey);

  useEffect(() => {
    if (!monthPickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(e.target as Node)) {
        setMonthPickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMonthPickerOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [monthPickerOpen]);

  const shiftSelectedPeriod = (delta: number) => {
    if (selectedMonth === 'all') {
      setSelectedYear((y) => Math.max(2020, Math.min(2099, y + delta)));
      return;
    }
    const nextMonthIdx = selectedMonth - 1 + delta;
    const targetDate = new Date(selectedYear, nextMonthIdx, 1, 12, 0, 0, 0);
    setSelectedYear(targetDate.getFullYear());
    setSelectedMonth(targetDate.getMonth() + 1);
  };

  const shiftPulseDate = (deltaDays: number) => {
    const d = parseDateKeyLocal(pulseDateKey);
    d.setDate(d.getDate() + deltaDays);
    setPulseDateKey(toLocalDateKey(d));
  };

  const selectedPeriodLabel = useMemo(() => {
    if (selectedMonth === 'all') return `All ${selectedYear}`;
    const label = MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label || '';
    return `${label} ${selectedYear}`;
  }, [selectedMonth, selectedYear]);

  const isViewingCurrentMonth =
    selectedMonth === defaultMonth && selectedYear === defaultYear;
  const isPulseToday = pulseDateKey === todayDateKey;

  const visibleColumns: VisibleCarryForwardColumn[] = useMemo(
    () =>
      resolveVisibleCarryForwardMembers({
        members,
        workspaceProfiles,
        boardMembers,
        isAdmin,
        currentAccountId: session?.accountId || null,
      }),
    [members, workspaceProfiles, boardMembers, isAdmin, session?.accountId]
  );

  const missingTeamMembers = useMemo(
    () =>
      isAdmin
        ? findMissingTeamMembersForCarryForward({
            cfMembers: members,
            workspaceProfiles,
            boardMembers,
          })
        : [],
    [isAdmin, members, workspaceProfiles, boardMembers]
  );

  const missingPastDates = useMemo(
    () =>
      isAdmin && loaded && members.length > 0
        ? getMissingPastWorkingDatesSummary({
            entries,
            settings,
            customHolidays: holidays,
            todayDateKey,
          })
        : [],
    [isAdmin, loaded, members.length, entries, settings, holidays, todayDateKey]
  );

  const visibleRawColumns = useMemo(
    () => visibleColumns.map((item) => item.column),
    [visibleColumns]
  );

  const ownColumn = useMemo(() => {
    if (!session) return null;
    return (
      visibleColumns.find(
        (item) =>
          item.column.linkedAccountId === session.accountId ||
          item.resolvedAccountId === session.accountId
      )?.column || null
    );
  }, [session, visibleColumns]);

  const activeMobileColumnId = useMemo(() => {
    if (mobileColumnId && visibleRawColumns.some((c) => c.columnId === mobileColumnId)) {
      return mobileColumnId;
    }
    if (ownColumn) return ownColumn.columnId;
    return visibleRawColumns[0]?.columnId || '';
  }, [mobileColumnId, visibleRawColumns, ownColumn]);

  const sheet = useMemo(
    () =>
      computeCarryForwardSheet({
        year: selectedYear,
        monthFilter: selectedMonth,
        columns: visibleRawColumns,
        entries,
        settings,
        customHolidays: holidays,
        todayDateKey,
      }),
    [selectedYear, selectedMonth, visibleRawColumns, entries, settings, holidays, todayDateKey]
  );

  const liveToday = useMemo(
    () =>
      computeLiveTodaySummary({
        todayDateKey,
        visibleColumns,
        entries,
        settings,
        customHolidays: holidays,
      }),
    [todayDateKey, visibleColumns, entries, settings, holidays]
  );

  const pulseSummary = useMemo(
    () =>
      pulseDateKey === todayDateKey
        ? liveToday
        : computeLiveTodaySummary({
            todayDateKey: pulseDateKey,
            visibleColumns,
            entries,
            settings,
            customHolidays: holidays,
          }),
    [pulseDateKey, todayDateKey, liveToday, visibleColumns, entries, settings, holidays]
  );

  const unreadAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'unread'),
    [alerts]
  );

  const todayIsMarkedHoliday = useMemo(
    () => holidays.some((h) => h.dateKey === todayDateKey),
    [holidays, todayDateKey]
  );

  const customHolidayMap = useMemo(() => buildCustomHolidayMap(holidays), [holidays]);

  const entryByDateCol = useMemo(() => {
    const map = new Map<string, CarryForwardEntry>();
    for (const e of entries) {
      map.set(`${e.dateKey}__${e.columnId}`, e);
    }
    return map;
  }, [entries]);

  const activeQuickColumn = useMemo(() => {
    if (!isAdmin) return ownColumn;
    if (quickColId && visibleColumns.some((v) => v.column.columnId === quickColId)) {
      return visibleColumns.find((v) => v.column.columnId === quickColId)?.column || null;
    }
    const firstPending = liveToday.rows.find((r) => r.status === 'pending');
    if (firstPending) {
      return visibleColumns.find((v) => v.column.columnId === firstPending.columnId)?.column || null;
    }
    return ownColumn || visibleColumns[0]?.column || null;
  }, [isAdmin, ownColumn, quickColId, visibleColumns, liveToday.rows]);

  const activeQuickExisting = useMemo(
    () =>
      activeQuickColumn
        ? entryByDateCol.get(`${todayDateKey}__${activeQuickColumn.columnId}`) || null
        : null,
    [activeQuickColumn, entryByDateCol, todayDateKey]
  );

  const activeQuickSchedule = useMemo(() => {
    if (!activeQuickColumn) return null;
    return resolveDayTarget({
      dateKey: todayDateKey,
      member: activeQuickColumn,
      entry: activeQuickExisting,
      config,
      isHoliday: liveToday.isHoliday,
    });
  }, [activeQuickColumn, todayDateKey, activeQuickExisting, config, liveToday.isHoliday]);

  useEffect(() => {
    if (!activeQuickColumn) return;
    if (activeQuickExisting?.status === 'leave') {
      setQuickStatus('leave');
      setQuickDoneStr('0');
    } else if (activeQuickExisting?.status === 'logged') {
      setQuickStatus('logged');
      setQuickDoneStr(String(activeQuickExisting.doneCount));
    } else {
      setQuickStatus('logged');
      setQuickDoneStr('');
    }
  }, [activeQuickColumn?.columnId, activeQuickExisting?.status, activeQuickExisting?.doneCount]);

  const quickPresets = useMemo(
    () => buildQuickPresets(activeQuickSchedule?.target ?? config.fullDayTarget),
    [activeQuickSchedule?.target, config.fullDayTarget]
  );

  const canEditColumn = (item: VisibleCarryForwardColumn): boolean => {
    if (!session) return false;
    if (isAdmin) return true;
    return (
      item.column.linkedAccountId === session.accountId ||
      item.resolvedAccountId === session.accountId
    );
  };

  const editableColumns = useMemo(
    () => visibleColumns.filter((item) => canEditColumn(item)).map((item) => item.column),
    [visibleColumns, session, isAdmin]
  );

  const todayFillProgress = useMemo(() => {
    const row = sheet.rows.find((r) => r.dateKey === todayDateKey);
    if (row) return computeDayFillProgress(row, visibleRawColumns);
    const totalTrackable = liveToday.rows.filter(
      (r) => r.status !== 'holiday' && r.status !== 'untracked'
    ).length;
    const loggedCount = liveToday.rows.filter((r) => r.status === 'logged').length;
    const leaveCount = liveToday.rows.filter((r) => r.status === 'leave').length;
    const pendingCount = Math.max(0, totalTrackable - loggedCount - leaveCount);
    return {
      loggedCount,
      leaveCount,
      pendingCount,
      totalTrackable,
      isComplete: totalTrackable > 0 && pendingCount === 0,
      rowDone: liveToday.teamActual,
      rowTarget: liveToday.teamTarget,
      ratio: totalTrackable > 0 ? Math.min(1, (loggedCount + leaveCount) / totalTrackable) : 0,
    };
  }, [sheet.rows, todayDateKey, visibleRawColumns, liveToday]);

  const openPanel = (panel: AdminPanel) => {
    if (adminPanel === panel) {
      setAdminPanel('none');
      return;
    }
    if (panel === 'settings') {
      setFullTargetDraft(String(config.fullDayTarget));
      setHalfTargetDraft(String(config.halfDayTarget));
      setLeaveTargetDraft(String(config.leaveTarget));
      setStartDateDraft(config.trackingStartDate);
    }
    if (panel === 'columns') {
      setNewColStartDate(config.trackingStartDate);
    }
    setAdminPanel(panel);
  };

  const showToast = (
    type: 'ok' | 'err' | 'celebrate',
    text: string,
    opts?: { undoAction?: boolean; copyWaDateKey?: string; durationMs?: number }
  ) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const id = ++toastIdRef.current;
    setFeedback({
      id,
      type,
      text,
      undoAction: opts?.undoAction,
      copyWaDateKey: opts?.copyWaDateKey,
    });
    const ms = opts?.durationMs ?? (type === 'celebrate' ? 5200 : opts?.undoAction ? 4600 : 3200);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setFeedback((prev) => (prev?.id === id ? null : prev));
    }, ms);
  };

  const triggerCellFlash = (dateKey: string, columnId: string, kind: CellFlashKind) => {
    const key = `${dateKey}__${columnId}`;
    const existingTimer = flashTimersRef.current[key];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }
    setCellFlashMap((prev) => ({
      ...prev,
      [key]: { kind, seq: (prev[key]?.seq ?? 0) + 1 },
    }));
    flashTimersRef.current[key] = window.setTimeout(() => {
      delete flashTimersRef.current[key];
      setCellFlashMap((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, 760);
  };

  const getCellFlashClass = (dateKey: string, columnId: string): string => {
    const flash = cellFlashMap[`${dateKey}__${columnId}`];
    if (!flash) return '';
    if (flash.kind === 'gold') return 'rk-cell-pop rk-hit-ring-gold';
    if (flash.kind === 'emerald') return 'rk-cell-pop rk-hit-ring-emerald';
    if (flash.kind === 'shortfall') return 'rk-cell-pop rk-shortfall-cue';
    return 'rk-cell-pop';
  };

  const resolveFlashKind = (
    status: CarryForwardEntryStatus,
    doneCount: number,
    effectiveTarget: number
  ): CellFlashKind => {
    if (status === 'leave') return 'neutral';
    if (effectiveTarget > 0 && doneCount > effectiveTarget) return 'gold';
    if (effectiveTarget > 0 && doneCount >= effectiveTarget) return 'emerald';
    if (effectiveTarget > doneCount) return 'shortfall';
    return 'neutral';
  };

  const computeEffectiveTargetForSave = (
    col: CarryForwardMember,
    dateKey: string,
    payload: Pick<CellSavePayload, 'status' | 'dayMode' | 'doneCount' | 'targetOverride'>,
    existing: CarryForwardEntry | null
  ): number => {
    const simEntry: CarryForwardEntry = {
      entryId: existing?.entryId ?? `${dateKey}__${col.columnId}`,
      boardId: existing?.boardId ?? col.boardId,
      dateKey,
      columnId: col.columnId,
      status: payload.status,
      dayMode: payload.dayMode,
      doneCount: payload.doneCount,
      targetOverride:
        payload.targetOverride !== undefined ? payload.targetOverride : existing?.targetOverride ?? -1,
      highlighted: existing?.highlighted ?? false,
      source: existing?.source ?? (isAdmin ? 'admin' : 'manual'),
      note: existing?.note ?? '',
      updatedByAccountId: session?.accountId ?? '',
      isShared: true,
      createdAt: existing?.createdAt as CarryForwardEntry['createdAt'],
      updatedAt: existing?.updatedAt as CarryForwardEntry['updatedAt'],
    };
    return resolveDayTarget({
      dateKey,
      member: col,
      entry: simEntry,
      config,
      isHoliday: getHolidayInfo(dateKey, customHolidayMap).isHoliday,
    }).target;
  };

  const checkDayCompleteTransition = (
    dateKey: string,
    overrides: Record<string, { status: CarryForwardEntryStatus; doneCount: number } | null>
  ): boolean => {
    if (getHolidayInfo(dateKey, customHolidayMap).isHoliday) return false;
    const sheetRow = sheet.rows.find((r) => r.dateKey === dateKey);
    if (sheetRow) {
      const before = computeDayFillProgress(sheetRow, visibleRawColumns);
      if (before.isComplete) return false;
      const nextCells: ComputedSheetRow['cellsByColumnId'] = { ...sheetRow.cellsByColumnId };
      for (const [colId, ov] of Object.entries(overrides)) {
        const curCell = nextCells[colId];
        if (!curCell) continue;
        if (ov === null) {
          nextCells[colId] = { ...curCell, status: 'pending', doneValue: null };
        } else {
          nextCells[colId] = {
            ...curCell,
            status: ov.status === 'leave' ? 'leave' : 'logged',
            doneValue: ov.status === 'leave' ? 0 : ov.doneCount,
          };
        }
      }
      const after = computeDayFillProgress(
        { ...sheetRow, cellsByColumnId: nextCells },
        visibleRawColumns
      );
      return after.isComplete;
    }

    let totalTrackable = 0;
    let beforePending = 0;
    let afterPending = 0;
    for (const col of visibleRawColumns) {
      const existing = entryByDateCol.get(`${dateKey}__${col.columnId}`) || null;
      const colStart = col.trackingStartDate || config.trackingStartDate;
      const hasOv = Object.prototype.hasOwnProperty.call(overrides, col.columnId);
      const ov = hasOv ? overrides[col.columnId] : undefined;
      if (!existing && !ov && dateKey < colStart) continue;
      totalTrackable += 1;
      if (!existing || (existing.status !== 'logged' && existing.status !== 'leave')) {
        beforePending += 1;
      }
      const afterStatus = hasOv ? ov?.status : existing?.status;
      if (afterStatus !== 'logged' && afterStatus !== 'leave') {
        afterPending += 1;
      }
    }
    return totalTrackable > 0 && beforePending > 0 && afterPending === 0;
  };

  const pushUndo = (action: UndoAction) => {
    setUndoStack((prev) => pushUndoSnapshot(prev, action, UNDO_STACK_MAX));
    setRedoStack([]);
  };

  const openCellEditor = (columnId: string, dateKey: string, prefillDigit?: string) => {
    const colItem = visibleColumns.find((v) => v.column.columnId === columnId);
    if (!colItem) return;
    if (!session) {
      onRequestSignIn();
      return;
    }
    if (!canEditColumn(colItem)) {
      showToast('err', `Only ${colItem.column.displayName} or an admin can edit this column.`);
      return;
    }

    setActiveMatrixCell({ dateKey, columnId });
    const existing = entryByDateCol.get(`${dateKey}__${columnId}`) || null;
    editorPrefillModeRef.current = prefillDigit !== undefined ? 'end' : 'select';
    setEditorTarget({
      columnId,
      displayName: colItem.column.displayName,
      dateKey,
    });
    setEditStatus(prefillDigit !== undefined ? 'logged' : existing?.status || 'logged');
    setEditDayMode(existing?.dayMode || 'auto');
    setEditDoneStr(
      prefillDigit !== undefined
        ? prefillDigit
        : existing?.status === 'logged'
        ? String(existing.doneCount)
        : '0'
    );
    setEditNote(existing?.note || '');
    setEditTargetOverrideStr(
      existing && existing.targetOverride >= 0 ? String(existing.targetOverride) : ''
    );
    setEditHighlighted(Boolean(existing?.highlighted));
  };

  const focusMatrixCell = (coords: MatrixCellCoords) => {
    setActiveMatrixCell(coords);
    const selector = `[data-cf-cell="${coords.dateKey}__${coords.columnId}"]`;
    const el = desktopMatrixRef.current?.querySelector<HTMLButtonElement>(selector);
    el?.focus();
  };

  const handleDirectCellSave = async (params: {
    columnId: string;
    dateKey: string;
    payload: CellSavePayload;
    soundKind: 'step' | 'toggle' | 'tap';
    toastText: string;
    pendingDoneToken?: { key: string; seq: number };
  }) => {
    const col = visibleColumns.find((v) => v.column.columnId === params.columnId)?.column;
    if (!col || !session) return;
    const prevEntry = entryByDateCol.get(`${params.dateKey}__${params.columnId}`) || null;
    try {
      await onSaveCell({
        columnId: params.columnId,
        dateKey: params.dateKey,
        status: params.payload.status,
        dayMode: params.payload.dayMode,
        doneCount: params.payload.doneCount,
        note: params.payload.note,
        targetOverride: isAdmin ? params.payload.targetOverride : undefined,
        highlighted: isAdmin ? params.payload.highlighted : undefined,
      });
      pushUndo({
        kind: 'cell',
        label: `${col.displayName} (${formatShortSheetDate(params.dateKey)})`,
        columnId: params.columnId,
        dateKey: params.dateKey,
        prevEntry: prevEntry ? { ...prevEntry } : null,
        nextEntry: { ...params.payload },
      });
      setSessionCombo((c) => c + 1);
      const effTarget = computeEffectiveTargetForSave(col, params.dateKey, params.payload, prevEntry);
      triggerCellFlash(
        params.dateKey,
        params.columnId,
        resolveFlashKind(params.payload.status, params.payload.doneCount, effTarget)
      );
      const completedDay = checkDayCompleteTransition(params.dateKey, {
        [params.columnId]: { status: params.payload.status, doneCount: params.payload.doneCount },
      });
      if (completedDay) {
        playScoreFeedback({ enabled: !!soundEnabled, kind: 'major' });
        showToast(
          'celebrate',
          `Day complete · ${formatShortSheetDate(params.dateKey)}`,
          { undoAction: true, copyWaDateKey: params.dateKey }
        );
      } else {
        playScoreFeedback({ enabled: !!soundEnabled, kind: params.soundKind });
        showToast('ok', params.toastText, { undoAction: true });
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not update cell.');
    } finally {
      if (params.pendingDoneToken) {
        const cur = pendingDoneRef.current.get(params.pendingDoneToken.key);
        if (cur && cur.seq === params.pendingDoneToken.seq) {
          pendingDoneRef.current.delete(params.pendingDoneToken.key);
        }
      }
    }
  };

  const handleMatrixCellKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    columnId: string,
    dateKey: string
  ) => {
    const mod = e.ctrlKey || e.metaKey || e.altKey;
    const navDirMap: Record<string, MatrixNavDirection> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };
    const navDir = navDirMap[e.key];
    if (navDir && !mod) {
      e.preventDefault();
      const next = findNextEditableCell(sheet.rows, editableColumns, { dateKey, columnId }, navDir);
      if (next) focusMatrixCell(next);
      return;
    }
    if (mod) return;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openCellEditor(columnId, dateKey);
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      openCellEditor(columnId, dateKey, e.key);
      return;
    }
    const existing = entryByDateCol.get(`${dateKey}__${columnId}`) || null;
    const col = visibleColumns.find((v) => v.column.columnId === columnId)?.column;
    if (!col) return;

    if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault();
      const delta = e.key === '-' ? -1 : 1;
      const pendingKey = `${dateKey}::${columnId}`;
      const base =
        pendingDoneRef.current.get(pendingKey)?.value ??
        (existing?.status === 'logged' ? existing.doneCount : 0);
      const nextDone = Math.min(VALIDATION_LIMITS.MAX_CF_TARGET, Math.max(0, base + delta));
      const seq = ++pendingDoneSeqRef.current;
      pendingDoneRef.current.set(pendingKey, { value: nextDone, seq });
      void handleDirectCellSave({
        columnId,
        dateKey,
        payload: {
          status: 'logged',
          dayMode: existing?.dayMode || 'auto',
          doneCount: nextDone,
          note: existing?.note || '',
          targetOverride: isAdmin && existing && existing.targetOverride >= 0 ? existing.targetOverride : undefined,
          highlighted: isAdmin ? existing?.highlighted : undefined,
        },
        soundKind: 'step',
        toastText: `${col.displayName} ${formatShortSheetDate(dateKey)} → ${nextDone} CVs.`,
        pendingDoneToken: { key: pendingKey, seq },
      });
      return;
    }
    if (e.key === 'l' || e.key === 'L') {
      e.preventDefault();
      pendingDoneRef.current.delete(`${dateKey}::${columnId}`);
      const nextStatus: CarryForwardEntryStatus = existing?.status === 'leave' ? 'logged' : 'leave';
      void handleDirectCellSave({
        columnId,
        dateKey,
        payload: {
          status: nextStatus,
          dayMode: existing?.dayMode || 'auto',
          doneCount: 0,
          note: existing?.note || '',
          targetOverride: isAdmin && existing && existing.targetOverride >= 0 ? existing.targetOverride : undefined,
          highlighted: isAdmin ? existing?.highlighted : undefined,
        },
        soundKind: 'toggle',
        toastText:
          nextStatus === 'leave'
            ? `Marked ${col.displayName} as Leave (${formatShortSheetDate(dateKey)}).`
            : `Set ${col.displayName} to 0 CVs (${formatShortSheetDate(dateKey)}).`,
      });
      return;
    }
    if ((e.key === 'h' || e.key === 'H') && isAdmin) {
      e.preventDefault();
      const nextHighlighted = !Boolean(existing?.highlighted);
      void handleDirectCellSave({
        columnId,
        dateKey,
        payload: {
          status: existing?.status || 'logged',
          dayMode: existing?.dayMode || 'auto',
          doneCount: existing?.status === 'logged' ? existing.doneCount : 0,
          note: existing?.note || '',
          targetOverride: existing && existing.targetOverride >= 0 ? existing.targetOverride : undefined,
          highlighted: nextHighlighted,
        },
        soundKind: 'toggle',
        toastText: `${nextHighlighted ? 'Highlighted' : 'Un-highlighted'} ${col.displayName} (${formatShortSheetDate(dateKey)}).`,
      });
      return;
    }
    if ((e.key === 'f' || e.key === 'F') && isAdmin) {
      e.preventDefault();
      openFillDateModal(dateKey);
    }
  };

  const applyUndoAction = async (action: UndoAction, direction: 'undo' | 'redo') => {
    setUndoBusy(true);
    try {
      if (action.kind === 'cell') {
        const target = direction === 'undo' ? action.prevEntry : action.nextEntry;
        if (!target) {
          await onClearCell({ columnId: action.columnId, dateKey: action.dateKey });
        } else {
          const override =
            'targetOverride' in target && target.targetOverride !== undefined && target.targetOverride >= 0
              ? target.targetOverride
              : undefined;
          await onSaveCell({
            columnId: action.columnId,
            dateKey: action.dateKey,
            status: target.status,
            dayMode: target.dayMode,
            doneCount: target.doneCount,
            note: target.note || '',
            targetOverride: isAdmin ? override : undefined,
            highlighted: isAdmin ? target.highlighted : undefined,
          });
        }
        triggerCellFlash(action.dateKey, action.columnId, 'neutral');
      } else {
        if (direction === 'undo') {
          const restoreItems: Array<{
            columnId: string;
            status: CarryForwardEntryStatus;
            dayMode: CarryForwardDayMode;
            doneCount: number;
            note?: string;
          }> = [];
          const clearColIds: string[] = [];
          for (const ch of action.changes) {
            if (ch.prevEntry) {
              restoreItems.push({
                columnId: ch.columnId,
                status: ch.prevEntry.status,
                dayMode: ch.prevEntry.dayMode,
                doneCount: ch.prevEntry.doneCount,
                note: ch.prevEntry.note,
              });
            } else {
              clearColIds.push(ch.columnId);
            }
          }
          if (restoreItems.length > 0) {
            await onSaveDateBatch({ dateKey: action.dateKey, items: restoreItems });
          }
          for (const colId of clearColIds) {
            await onClearCell({ columnId: colId, dateKey: action.dateKey });
          }
        } else {
          await onSaveDateBatch({
            dateKey: action.dateKey,
            items: action.changes.map((ch) => ch.nextItem),
          });
        }
        for (const ch of action.changes) {
          triggerCellFlash(action.dateKey, ch.columnId, 'neutral');
        }
      }
      playScoreFeedback({ enabled: !!soundEnabled, kind: 'toggle' });
      setSessionCombo((c) => (direction === 'undo' ? Math.max(0, c - 1) : c + 1));
      showToast('ok', `${direction === 'undo' ? 'Undid' : 'Redid'}: ${action.label}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : `Could not ${direction} change.`);
      throw err;
    } finally {
      setUndoBusy(false);
    }
  };

  const handleUndo = async () => {
    if (undoBusy) return;
    const { item, rest } = popUndoSnapshot(undoStack);
    if (!item) return;
    try {
      await applyUndoAction(item, 'undo');
      setUndoStack(rest);
      setRedoStack((prev) => pushUndoSnapshot(prev, item, UNDO_STACK_MAX));
    } catch {
      // Keep stack unchanged on failure; toast already surfaced
    }
  };

  const handleRedo = async () => {
    if (undoBusy) return;
    const { item, rest } = popUndoSnapshot(redoStack);
    if (!item) return;
    try {
      await applyUndoAction(item, 'redo');
      setRedoStack(rest);
      setUndoStack((prev) => pushUndoSnapshot(prev, item, UNDO_STACK_MAX));
    } catch {
      // Keep stack unchanged on failure; toast already surfaced
    }
  };

  undoActionRef.current = { runUndo: handleUndo, runRedo: handleRedo };

  useEffect(() => {
    if (!session) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (editorTarget || fillDateKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          void undoActionRef.current.runRedo();
        } else {
          void undoActionRef.current.runUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        void undoActionRef.current.runRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, editorTarget, fillDateKey]);

  useEffect(() => {
    if (!editorTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingCell) {
        setEditorTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorTarget, savingCell]);

  useEffect(() => {
    if (!editorTarget || editStatus !== 'logged') return;
    const input = editorDoneInputRef.current;
    if (!input) return;
    input.focus();
    if (editorPrefillModeRef.current === 'select') {
      input.select();
    }
  }, [editorTarget, editStatus]);

  useEffect(() => {
    if (!fillDateKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingFillDate) {
        setFillDateKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fillDateKey, savingFillDate]);

  useEffect(() => {
    if (!fillDateKey) {
      fillAutoFocusKeyRef.current = null;
      return;
    }
    if (fillAutoFocusKeyRef.current === fillDateKey) return;
    fillAutoFocusKeyRef.current = fillDateKey;
    const firstBlank = visibleColumns.find((item) => {
      const d = fillRows[item.column.columnId];
      return d && d.status !== 'leave' && d.doneStr.trim() === '';
    });
    const firstEnabled = visibleColumns.find((item) => {
      const d = fillRows[item.column.columnId];
      return !d || d.status !== 'leave';
    });
    const targetColId = firstBlank?.column.columnId ?? firstEnabled?.column.columnId;
    if (targetColId) {
      const el = fillInputRefs.current[targetColId];
      el?.focus();
      el?.select();
    }
  }, [fillDateKey, visibleColumns, fillRows]);

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorTarget) return;
    const col = visibleColumns.find((v) => v.column.columnId === editorTarget.columnId)?.column;
    const prevEntry = entryByDateCol.get(`${editorTarget.dateKey}__${editorTarget.columnId}`) || null;
    const parsedDone =
      editStatus === 'leave'
        ? 0
        : Math.min(VALIDATION_LIMITS.MAX_CF_TARGET, Math.max(0, Math.round(Number(editDoneStr) || 0)));
    const parsedOverride =
      isAdmin && editTargetOverrideStr.trim() !== ''
        ? Math.min(
            VALIDATION_LIMITS.MAX_CF_TARGET,
            Math.max(0, Math.round(Number(editTargetOverrideStr) || 0))
          )
        : -1;
    const payload: CellSavePayload = {
      status: editStatus,
      dayMode: editDayMode,
      doneCount: parsedDone,
      note: editNote,
      targetOverride: isAdmin ? parsedOverride : undefined,
      highlighted: isAdmin ? editHighlighted : undefined,
    };

    setSavingCell(true);
    try {
      await onSaveCell({
        columnId: editorTarget.columnId,
        dateKey: editorTarget.dateKey,
        ...payload,
      });
      pushUndo({
        kind: 'cell',
        label: `${editorTarget.displayName} (${formatShortSheetDate(editorTarget.dateKey)})`,
        columnId: editorTarget.columnId,
        dateKey: editorTarget.dateKey,
        prevEntry: prevEntry ? { ...prevEntry } : null,
        nextEntry: payload,
      });
      setSessionCombo((c) => c + 1);
      if (col) {
        const effTarget = computeEffectiveTargetForSave(col, editorTarget.dateKey, payload, prevEntry);
        triggerCellFlash(
          editorTarget.dateKey,
          editorTarget.columnId,
          resolveFlashKind(editStatus, parsedDone, effTarget)
        );
      }
      const completedDay = checkDayCompleteTransition(editorTarget.dateKey, {
        [editorTarget.columnId]: { status: editStatus, doneCount: parsedDone },
      });
      const savedTarget = editorTarget;
      setEditorTarget(null);
      if (completedDay) {
        playScoreFeedback({ enabled: !!soundEnabled, kind: 'major' });
        showToast(
          'celebrate',
          `Day complete · ${formatShortSheetDate(savedTarget.dateKey)}`,
          { undoAction: true, copyWaDateKey: savedTarget.dateKey }
        );
      } else {
        playScoreFeedback({
          enabled: !!soundEnabled,
          kind: editStatus === 'leave' ? 'toggle' : 'tap',
        });
        showToast(
          'ok',
          `Saved ${savedTarget.displayName} for ${formatShortSheetDate(savedTarget.dateKey)}.`,
          { undoAction: true }
        );
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSavingCell(false);
    }
  };

  const handleClearEditor = async () => {
    if (!editorTarget) return;
    const prevEntry = entryByDateCol.get(`${editorTarget.dateKey}__${editorTarget.columnId}`) || null;
    setSavingCell(true);
    try {
      await onClearCell({
        columnId: editorTarget.columnId,
        dateKey: editorTarget.dateKey,
      });
      if (prevEntry) {
        pushUndo({
          kind: 'cell',
          label: `Clear ${editorTarget.displayName} (${formatShortSheetDate(editorTarget.dateKey)})`,
          columnId: editorTarget.columnId,
          dateKey: editorTarget.dateKey,
          prevEntry: { ...prevEntry },
          nextEntry: null,
        });
      }
      triggerCellFlash(editorTarget.dateKey, editorTarget.columnId, 'neutral');
      playScoreFeedback({ enabled: !!soundEnabled, kind: 'toggle' });
      const savedTarget = editorTarget;
      setEditorTarget(null);
      showToast(
        'ok',
        `Cleared ${savedTarget.displayName} for ${formatShortSheetDate(savedTarget.dateKey)}.`,
        { undoAction: Boolean(prevEntry) }
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not clear entry.');
    } finally {
      setSavingCell(false);
    }
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        fullDayTarget: Number(fullTargetDraft),
        halfDayTarget: Number(halfTargetDraft),
        leaveTarget: Number(leaveTargetDraft),
        trackingStartDate: startDateDraft || DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
        leaveCheckInEnabled: config.leaveCheckInEnabled,
      });
      showToast('ok', 'Target rules updated across the tracker.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save target rules.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleLeaveCheckInClick = async () => {
    const nextEnabled = !config.leaveCheckInEnabled;
    setTogglingCheckIn(true);
    try {
      await onToggleLeaveCheckIn(nextEnabled);
      showToast(
        'ok',
        nextEnabled
          ? 'Welcome Back Leave Check-In popup turned ON and saved.'
          : 'Welcome Back Leave Check-In popup turned OFF and saved.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not update popup setting.');
    } finally {
      setTogglingCheckIn(false);
    }
  };

  const handleAddColumnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenProfile = workspaceProfiles.find((p) => p.accountId === newColAccountId);
    const displayName = (newColName.trim() || chosenProfile?.name || '').trim();
    if (!displayName) {
      showToast('err', 'Enter a recruiter name or select a teammate account.');
      return;
    }
    setAddingCol(true);
    try {
      await onAddColumn({
        displayName,
        linkedAccountId: newColAccountId || undefined,
        sortOrder: members.length + 1,
        trackingStartDate: newColStartDate || config.trackingStartDate,
        scheduleMode: newColSchedule,
      });
      setNewColName('');
      setNewColAccountId('');
      setNewColSchedule('full');
      showToast('ok', `Added ${displayName} to Carry Forward sheet.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not add column.');
    } finally {
      setAddingCol(false);
    }
  };

  const handleAddTempRange = async (col: CarryForwardMember) => {
    const draft = rangeDraftByCol[col.columnId];
    if (!draft?.startDate || !draft?.endDate) {
      showToast('err', 'Pick both start and end dates for the temporary half-day range.');
      return;
    }
    const existing = Array.isArray(col.tempHalfDayRanges) ? col.tempHalfDayRanges : [];
    if (existing.length >= VALIDATION_LIMITS.MAX_CF_TEMP_RANGES) {
      showToast('err', `Maximum ${VALIDATION_LIMITS.MAX_CF_TEMP_RANGES} temporary ranges reached.`);
      return;
    }
    const [startDate, endDate] =
      draft.startDate <= draft.endDate
        ? [draft.startDate, draft.endDate]
        : [draft.endDate, draft.startDate];
    try {
      await onUpdateColumn({
        columnId: col.columnId,
        tempHalfDayRanges: [
          ...existing,
          { startDate, endDate, note: (draft.note || '').trim().slice(0, 120) },
        ],
      });
      setRangeDraftByCol((prev) => ({
        ...prev,
        [col.columnId]: { startDate: '', endDate: '', note: '' },
      }));
      showToast('ok', `Added temporary half-day range for ${col.displayName}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not add range.');
    }
  };

  const handleRemoveTempRange = async (col: CarryForwardMember, index: number) => {
    const next = (col.tempHalfDayRanges || []).filter((_, i) => i !== index);
    try {
      await onUpdateColumn({
        columnId: col.columnId,
        tempHalfDayRanges: next,
      });
      showToast('ok', `Removed temporary half-day range for ${col.displayName}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not remove range.');
    }
  };

  const handleExportCsv = () => {
    const csv = buildCarryForwardCsv({
      columns: visibleRawColumns,
      rows: sheet.rows,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const monthPart =
      selectedMonth === 'all' ? 'full-year' : String(selectedMonth).padStart(2, '0');
    a.download = `rkhrm-carry-forward-${selectedYear}-${monthPart}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mobileColumnItem =
    visibleColumns.find((v) => v.column.columnId === activeMobileColumnId) || null;
  const activeEditorColumn = editorTarget
    ? visibleColumns.find((v) => v.column.columnId === editorTarget.columnId)?.column || null
    : null;
  const activeEditorExisting = editorTarget
    ? entries.find(
        (e) => e.columnId === editorTarget.columnId && e.dateKey === editorTarget.dateKey
      ) || null
    : null;

  const activeEditorEffectiveTarget = useMemo(() => {
    if (!editorTarget || !activeEditorColumn) return config.fullDayTarget;
    const parsedOverride =
      isAdmin && editTargetOverrideStr.trim() !== ''
        ? Math.max(0, Math.round(Number(editTargetOverrideStr) || 0))
        : -1;
    const simEntry: CarryForwardEntry = {
      entryId: activeEditorExisting?.entryId ?? `${editorTarget.dateKey}__${activeEditorColumn.columnId}`,
      boardId: activeEditorExisting?.boardId ?? activeEditorColumn.boardId,
      dateKey: editorTarget.dateKey,
      columnId: activeEditorColumn.columnId,
      status: editStatus,
      dayMode: editDayMode,
      doneCount: editStatus === 'leave' ? 0 : Math.max(0, Math.round(Number(editDoneStr) || 0)),
      targetOverride: isAdmin ? parsedOverride : activeEditorExisting?.targetOverride ?? -1,
      highlighted: isAdmin ? editHighlighted : activeEditorExisting?.highlighted ?? false,
      source: activeEditorExisting?.source ?? (isAdmin ? 'admin' : 'manual'),
      note: editNote,
      updatedByAccountId: session?.accountId ?? '',
      isShared: true,
      createdAt: activeEditorExisting?.createdAt as CarryForwardEntry['createdAt'],
      updatedAt: activeEditorExisting?.updatedAt as CarryForwardEntry['updatedAt'],
    };
    return resolveDayTarget({
      dateKey: editorTarget.dateKey,
      member: activeEditorColumn,
      entry: simEntry,
      config,
      isHoliday: getHolidayInfo(editorTarget.dateKey, customHolidayMap).isHoliday,
    }).target;
  }, [
    editorTarget,
    activeEditorColumn,
    activeEditorExisting,
    isAdmin,
    editTargetOverrideStr,
    editStatus,
    editDayMode,
    editDoneStr,
    editHighlighted,
    editNote,
    session?.accountId,
    config,
    customHolidayMap,
  ]);

  const editorQuickPresets = useMemo(
    () => buildQuickPresets(activeEditorEffectiveTarget),
    [activeEditorEffectiveTarget]
  );

  const handleSaveHolidaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDateDraft || !holidayLabelDraft.trim()) {
      showToast('err', 'Pick a date and enter a holiday name.');
      return;
    }
    setSavingHoliday(true);
    try {
      await onSaveHoliday({
        dateKey: holidayDateDraft,
        label: holidayLabelDraft.trim(),
      });
      showToast('ok', `Marked ${formatShortSheetDate(holidayDateDraft)} as "${holidayLabelDraft.trim()}".`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save holiday.');
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleSyncTeamClick = async () => {
    setSyncingTeam(true);
    try {
      const added = await onSyncTeamMembers();
      if (added > 0) {
        showToast('ok', `Added ${added} missing team ${added === 1 ? 'member' : 'members'} to Carry Forward.`);
      } else {
        showToast('ok', 'All active non-admin team members are already on the sheet.');
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not sync team members.');
    } finally {
      setSyncingTeam(false);
    }
  };

  const openHolidayEditorForDate = (dateKey: string) => {
    if (!isAdmin) return;
    const existing = holidays.find((h) => h.dateKey === dateKey);
    setHolidayDateDraft(dateKey);
    setHolidayLabelDraft(
      existing?.label || (dateKey.endsWith('-12-25') ? 'Christmas' : 'Company Holiday')
    );
    setAdminPanel('holidays');
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below for iframe clipboard restrictions
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyWhatsAppForDate = async (dateKey: string) => {
    const summary =
      dateKey === pulseDateKey
        ? pulseSummary
        : computeLiveTodaySummary({
            todayDateKey: dateKey,
            visibleColumns,
            entries,
            settings,
            customHolidays: holidays,
          });
    const text = buildWhatsAppDailySummary(summary, sheetUrl);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      if (dateKey === pulseDateKey) {
        setCopiedDailyWa(true);
        if (dailyWaTimerRef.current !== null) window.clearTimeout(dailyWaTimerRef.current);
        dailyWaTimerRef.current = window.setTimeout(() => {
          dailyWaTimerRef.current = null;
          setCopiedDailyWa(false);
        }, 2200);
      }
      showToast('ok', `WhatsApp summary for ${formatShortSheetDate(dateKey)} copied — ready to paste!`);
    } else {
      showToast('err', 'Could not copy automatically. Please try again.');
    }
  };

  const handleCopyDailyWhatsApp = async () => {
    await handleCopyWhatsAppForDate(pulseDateKey);
  };

  const handleCopyMissingWhatsApp = async () => {
    const text = buildWhatsAppMissingDatesSummary(missingPastDates, sheetUrl);
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMissingWa(true);
      if (missingWaTimerRef.current !== null) window.clearTimeout(missingWaTimerRef.current);
      missingWaTimerRef.current = window.setTimeout(() => {
        missingWaTimerRef.current = null;
        setCopiedMissingWa(false);
      }, 2200);
      showToast('ok', 'WhatsApp reminder for unlogged dates copied.');
    } else {
      showToast('err', 'Could not copy automatically. Please try again.');
    }
  };

  const handleQuickSave = async (override?: {
    status?: CarryForwardEntryStatus;
    doneCount?: number;
  }) => {
    if (!activeQuickColumn || !session) return;
    const nextStatus = override?.status ?? quickStatus;
    const rawNum =
      override?.doneCount !== undefined
        ? override.doneCount
        : quickDoneStr.trim() === ''
        ? 0
        : Number(quickDoneStr);
    if (nextStatus === 'logged' && (!Number.isFinite(rawNum) || rawNum < 0)) {
      showToast('err', 'Enter 0 or higher for CVs.');
      return;
    }
    const nextDone = nextStatus === 'leave' ? 0 : Math.round(rawNum);
    const prevEntry = activeQuickExisting ? { ...activeQuickExisting } : null;
    const payload: CellSavePayload = {
      status: nextStatus,
      dayMode: activeQuickExisting?.dayMode || 'auto',
      doneCount: nextDone,
      note: activeQuickExisting?.note || '',
    };
    setSavingQuick(true);
    try {
      await onSaveCell({
        columnId: activeQuickColumn.columnId,
        dateKey: todayDateKey,
        ...payload,
      });
      pushUndo({
        kind: 'cell',
        label: `${activeQuickColumn.displayName} (Today)`,
        columnId: activeQuickColumn.columnId,
        dateKey: todayDateKey,
        prevEntry,
        nextEntry: payload,
      });
      setSessionCombo((c) => c + 1);
      const effTarget = activeQuickSchedule?.target ?? config.fullDayTarget;
      triggerCellFlash(
        todayDateKey,
        activeQuickColumn.columnId,
        resolveFlashKind(nextStatus, nextDone, effTarget)
      );
      const completedDay = checkDayCompleteTransition(todayDateKey, {
        [activeQuickColumn.columnId]: { status: nextStatus, doneCount: nextDone },
      });
      if (completedDay) {
        playScoreFeedback({ enabled: !!soundEnabled, kind: 'major' });
        showToast(
          'celebrate',
          `Day complete · ${formatShortSheetDate(todayDateKey)}`,
          { undoAction: true, copyWaDateKey: todayDateKey }
        );
      } else {
        playScoreFeedback({
          enabled: !!soundEnabled,
          kind: nextStatus === 'leave' ? 'toggle' : 'tap',
        });
        showToast(
          'ok',
          nextStatus === 'leave'
            ? `Marked ${activeQuickColumn.displayName} as Leave today.`
            : `Saved ${nextDone} CVs for ${activeQuickColumn.displayName} today.`,
          { undoAction: true }
        );
      }
      if (isAdmin) {
        const nextPending = liveToday.rows.find(
          (r) => r.status === 'pending' && r.columnId !== activeQuickColumn.columnId
        );
        if (nextPending) {
          setQuickColId(nextPending.columnId);
        }
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save today.');
    } finally {
      setSavingQuick(false);
    }
  };

  const buildInitialFillRowsForDate = (targetDateKey: string) => {
    const next: Record<
      string,
      {
        status: CarryForwardEntryStatus;
        dayMode: CarryForwardDayMode;
        doneStr: string;
        dirty: boolean;
      }
    > = {};
    for (const item of visibleColumns) {
      const existing = entryByDateCol.get(`${targetDateKey}__${item.column.columnId}`);
      next[item.column.columnId] = {
        status: existing?.status === 'leave' ? 'leave' : 'logged',
        dayMode: existing?.dayMode || 'auto',
        doneStr: existing?.status === 'logged' ? String(existing.doneCount) : existing?.status === 'leave' ? '0' : '',
        dirty: false,
      };
    }
    return next;
  };

  const openFillDateModal = (targetDateKey: string) => {
    if (!isAdmin) return;
    setFillDateKey(targetDateKey);
    setFillRows(buildInitialFillRowsForDate(targetDateKey));
  };

  const handleChangeFillDate = (nextDateKey: string) => {
    if (!nextDateKey) return;
    setFillDateKey(nextDateKey);
    setFillRows(buildInitialFillRowsForDate(nextDateKey));
  };

  const fillDateHolidayInfo = useMemo(
    () => (fillDateKey ? getHolidayInfo(fillDateKey, customHolidayMap) : null),
    [fillDateKey, customHolidayMap]
  );

  const fillRowsToSave = useMemo(() => {
    if (!fillDateKey) return [];
    const items: Array<{
      columnId: string;
      status: CarryForwardEntryStatus;
      dayMode: CarryForwardDayMode;
      doneCount: number;
    }> = [];
    for (const item of visibleColumns) {
      const draft = fillRows[item.column.columnId];
      if (!draft || !draft.dirty) continue;
      if (draft.status === 'leave') {
        items.push({
          columnId: item.column.columnId,
          status: 'leave',
          dayMode: draft.dayMode,
          doneCount: 0,
        });
      } else if (draft.doneStr.trim() !== '') {
        const parsed = Math.max(0, Math.round(Number(draft.doneStr) || 0));
        items.push({
          columnId: item.column.columnId,
          status: 'logged',
          dayMode: draft.dayMode,
          doneCount: parsed,
        });
      }
    }
    return items;
  }, [fillDateKey, visibleColumns, fillRows]);

  const handleFillBlanksAsZero = () => {
    setFillRows((prev) => {
      const next = { ...prev };
      for (const item of visibleColumns) {
        const cur = next[item.column.columnId];
        if (!cur) continue;
        if (cur.status !== 'leave' && cur.doneStr.trim() === '') {
          next[item.column.columnId] = { ...cur, status: 'logged', doneStr: '0', dirty: true };
        }
      }
      return next;
    });
  };

  const handleMarkAllFillLeave = () => {
    setFillRows((prev) => {
      const next = { ...prev };
      for (const item of visibleColumns) {
        const cur = next[item.column.columnId];
        if (!cur) continue;
        next[item.column.columnId] = { ...cur, status: 'leave', doneStr: '0', dirty: true };
      }
      return next;
    });
  };

  const fillYearRows = useMemo(() => {
    if (!fillDateKey) return [];
    const fillYear = Number(fillDateKey.slice(0, 4)) || selectedYear;
    const currentYearRows =
      selectedMonth === 'all' && selectedYear === fillYear
        ? sheet.rows
        : computeCarryForwardSheet({
            year: fillYear,
            monthFilter: 'all',
            columns: visibleRawColumns,
            entries,
            settings,
            customHolidays: holidays,
            todayDateKey,
          }).rows;
    if (fillDateKey.slice(5, 7) !== '01') return currentYearRows;
    const prevDecRows = computeCarryForwardSheet({
      year: fillYear - 1,
      monthFilter: 12,
      columns: visibleRawColumns,
      entries,
      settings,
      customHolidays: holidays,
      todayDateKey,
    }).rows;
    return [...prevDecRows, ...currentYearRows];
  }, [
    fillDateKey,
    selectedYear,
    selectedMonth,
    sheet.rows,
    visibleRawColumns,
    entries,
    settings,
    holidays,
    todayDateKey,
  ]);

  const fillImpactPreview = useMemo(() => {
    if (!fillDateKey) return null;
    const draftValues: Record<string, FillDateDraftValue | undefined> = {};
    for (const item of visibleColumns) {
      const colId = item.column.columnId;
      const d = fillRows[colId];
      if (!d) continue;
      draftValues[colId] = {
        status: d.status === 'leave' ? 'leave' : 'logged',
        dayMode: d.dayMode,
        doneStr: d.doneStr,
      };
    }
    return computeFillDateImpactPreview({
      rows: fillYearRows,
      targetDateKey: fillDateKey,
      columns: visibleRawColumns,
      draftValues,
      config,
      holidayMap: customHolidayMap,
    });
  }, [fillDateKey, visibleColumns, fillRows, fillYearRows, visibleRawColumns, config, customHolidayMap]);

  const handleMatchTargetFill = () => {
    if (!fillDateKey) return;
    const items = buildMatchTargetDraft(
      fillDateKey,
      visibleRawColumns,
      entries,
      config,
      customHolidayMap
    );
    if (items.length === 0) {
      showToast('ok', 'No blank eligible cells left to match target.');
      return;
    }
    setFillRows((prev) => {
      const next = { ...prev };
      for (const item of items) {
        const cur = next[item.columnId];
        if (!cur) continue;
        next[item.columnId] = {
          ...cur,
          status: 'logged',
          doneStr: String(item.doneCount),
          dirty: isFillDraftDirty('logged', String(item.doneCount)),
        };
      }
      return next;
    });
    playScoreFeedback({ enabled: !!soundEnabled, kind: 'tap' });
  };

  const handleCopyPrevDayFill = () => {
    if (!fillDateKey) return;
    const items = buildCopyPreviousDayDraft(fillYearRows, fillDateKey, visibleRawColumns);
    if (items.length === 0) {
      showToast('ok', 'No previous working day entries found to copy.');
      return;
    }
    setFillRows((prev) => {
      const next = { ...prev };
      for (const item of items) {
        const cur = next[item.columnId];
        if (!cur) continue;
        const doneStr = item.status === 'leave' ? '0' : String(item.doneCount);
        next[item.columnId] = {
          status: item.status,
          dayMode: item.dayMode,
          doneStr,
          dirty: isFillDraftDirty(item.status, doneStr),
        };
      }
      return next;
    });
    playScoreFeedback({ enabled: !!soundEnabled, kind: 'tap' });
  };

  const focusNextFillInput = (fromIndex: number, step: 1 | -1) => {
    for (let i = fromIndex + step; i >= 0 && i < visibleColumns.length; i += step) {
      const colId = visibleColumns[i].column.columnId;
      const el = fillInputRefs.current[colId];
      if (el && !el.disabled) {
        el.focus();
        el.select();
        return;
      }
    }
  };

  const handleSaveFillDateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fillDateKey || fillRowsToSave.length === 0) return;
    const targetDateKey = fillDateKey;
    const changes = fillRowsToSave.map((item) => {
      const prevEntry = entryByDateCol.get(`${targetDateKey}__${item.columnId}`) || null;
      return {
        columnId: item.columnId,
        prevEntry: prevEntry ? { ...prevEntry } : null,
        nextItem: { ...item },
      };
    });
    const overrides: Record<string, { status: CarryForwardEntryStatus; doneCount: number }> = {};
    for (const item of fillRowsToSave) {
      overrides[item.columnId] = { status: item.status, doneCount: item.doneCount };
    }
    setSavingFillDate(true);
    try {
      const count = await onSaveDateBatch({
        dateKey: targetDateKey,
        items: fillRowsToSave,
      });
      pushUndo({
        kind: 'batch',
        label: `Fill ${formatShortSheetDate(targetDateKey)} (${count})`,
        dateKey: targetDateKey,
        changes,
      });
      setSessionCombo((c) => c + count);
      for (const item of fillRowsToSave) {
        const col = visibleColumns.find((v) => v.column.columnId === item.columnId)?.column;
        const prevEntry = entryByDateCol.get(`${targetDateKey}__${item.columnId}`) || null;
        if (col) {
          const effTarget = computeEffectiveTargetForSave(
            col,
            targetDateKey,
            item,
            prevEntry
          );
          triggerCellFlash(
            targetDateKey,
            item.columnId,
            resolveFlashKind(item.status, item.doneCount, effTarget)
          );
        }
      }
      const completedDay = checkDayCompleteTransition(targetDateKey, overrides);
      setFillDateKey(null);
      if (completedDay) {
        playScoreFeedback({ enabled: !!soundEnabled, kind: 'major' });
        showToast(
          'celebrate',
          `Day complete · ${formatShortSheetDate(targetDateKey)} (${count} saved)`,
          { undoAction: true, copyWaDateKey: targetDateKey }
        );
      } else {
        playScoreFeedback({ enabled: !!soundEnabled, kind: 'tap' });
        showToast(
          'ok',
          `Saved ${count} ${count === 1 ? 'entry' : 'entries'} for ${formatShortSheetDate(targetDateKey)}.`,
          { undoAction: true }
        );
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not save date batch.');
    } finally {
      setSavingFillDate(false);
    }
  };

  // Strict privacy gate: Carry Forward cannot be viewed without signing in
  if (!session) {
    return (
      <div className="ea-card ea-shadow-float rounded-2xl px-6 py-14 text-center max-w-lg mx-auto my-6 space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3f8] text-[#0f2942]">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-[#0f2942]">
            Sign in to view Carry Forward
          </h1>
          <p className="text-sm text-slate-600">
            Daily CV targets, leave records, and Carry Forward numbers are private. Sign in to view and update your own column.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestSignIn}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#c81e1e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#a61717] rk-press"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Seed error notice */}
      {seedError && isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-[#fef3c7]/70 px-4 py-3 text-sm text-amber-950">
          <span>Could not finish preloading the December 2026 sheet: {seedError}</span>
          {onRetrySeed && (
            <button
              type="button"
              onClick={onRetrySeed}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 rk-press"
            >
              Retry Preload
            </button>
          )}
        </div>
      )}

      {/* Admin notice for missing past working days (e.g. Dec 23–24) */}
      {isAdmin && missingPastDates.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-[#fef3c7]/60 px-4 py-2.5 text-xs text-amber-950">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold">Unlogged past working {missingPastDates.length === 1 ? 'day' : 'days'}:</span>
            {missingPastDates.map((dk) => (
              <button
                key={dk}
                type="button"
                onClick={() => openFillDateModal(dk)}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-0.5 font-semibold tabular-nums text-amber-950 hover:bg-amber-100 rk-press"
                title={`Fill all recruiters for ${formatShortSheetDate(dk)}`}
              >
                {formatShortSheetDate(dk)}
              </button>
            ))}
            <span className="text-amber-900/90">
              · Click a date to fill everyone at once.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyMissingWhatsApp}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-950 hover:bg-amber-100 rk-press"
            >
              {copiedMissingWa ? (
                <Check className="h-3.5 w-3.5 text-[#059669]" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5" />
              )}
              <span>{copiedMissingWa ? 'Copied!' : 'WhatsApp Reminder'}</span>
            </button>
            <button
              type="button"
              onClick={() => openHolidayEditorForDate(missingPastDates[missingPastDates.length - 1])}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-950 hover:bg-amber-100 rk-press"
            >
              Mark Holiday
            </button>
          </div>
        </div>
      )}

      {/* Admin Real-Time Daily CV Pulse (defaults to Today, steppable to any date) */}
      {isAdmin && (
        <section
          aria-label="Today's Live CV Pulse"
          className="ea-card rounded-2xl overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-[#0f2942] via-[#163a5f] to-[#059669]" />
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        isPulseToday ? 'bg-[#059669] animate-pulse' : 'bg-slate-400'
                      }`}
                    />
                    <h2 className="text-base font-bold tracking-tight text-[#0f2942]">
                      {isPulseToday ? "Today's Live CV Pulse" : 'Daily CV Pulse'}
                    </h2>
                  </div>

                  {/* Leaderboard-style Day Stepper */}
                  <div className="inline-flex items-center bg-[#0f2942] border border-[#163a5f] rounded-xl p-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label="Previous day"
                      onClick={() => shiftPulseDate(-1)}
                      className="p-1 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 text-xs font-semibold text-white whitespace-nowrap tabular-nums">
                      {pulseSummary.dateLabel}
                    </span>
                    <button
                      type="button"
                      aria-label="Next day"
                      onClick={() => shiftPulseDate(1)}
                      className="p-1 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {!isPulseToday && (
                    <button
                      type="button"
                      onClick={() => setPulseDateKey(todayDateKey)}
                      className="rounded-lg border border-slate-200 bg-[#f9fafc] px-2.5 py-1 text-[11px] font-semibold text-[#0f2942] hover:bg-[#eef3f8] rk-press"
                    >
                      Back to Today
                    </button>
                  )}
                </div>

                {!pulseSummary.isHoliday && (
                  <p className="text-xs text-slate-600 tabular-nums">
                    Day total:{' '}
                    <span className="font-bold text-[#0f2942]">
                      <AnimatedNumber value={pulseSummary.teamActual} durationMs={280} pulseOnChange /> CVs
                    </span>{' '}
                    done out of{' '}
                    <span className="font-bold text-[#0f2942]">
                      <AnimatedNumber value={pulseSummary.teamTarget} durationMs={280} /> target
                    </span>{' '}
                    · {pulseSummary.counts.fullDay} Full · {pulseSummary.counts.halfDay} Half · {pulseSummary.counts.leave} Leave ·{' '}
                    {pulseSummary.counts.pending} Pending ·{' '}
                    <span className="font-semibold text-[#059669]">{pulseSummary.counts.met} Met</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pulseSummary.isHoliday && (
                  <span className="text-xs font-semibold text-[#b45309] bg-[#fef3c7] border border-amber-200 px-2.5 py-1 rounded-full">
                    Holiday · {pulseSummary.holidayLabel}
                  </span>
                )}
                {!pulseSummary.isHoliday && (
                  <button
                    type="button"
                    onClick={() => openFillDateModal(pulseDateKey)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f2942] hover:bg-[#eef3f8] rk-press"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    <span>Fill Day</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyDailyWhatsApp}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#ecfdf5] px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 rk-press"
                >
                  {copiedDailyWa ? (
                    <Check className="h-3.5 w-3.5 text-[#059669]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedDailyWa ? 'Copied!' : 'Copy WhatsApp'}</span>
                </button>
              </div>
            </div>

            {!pulseSummary.isHoliday && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#0f2942]/20 bg-gradient-to-br from-[#0f2942] to-[#163a5f] px-4 py-3 text-white">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                      Total CVs {isPulseToday ? 'Today' : formatShortSheetDate(pulseDateKey)}
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5 tabular-nums font-mono">
                      <AnimatedNumber
                        value={pulseSummary.teamActual}
                        durationMs={280}
                        pulseOnChange
                        className="text-2xl font-bold"
                      />
                      <span className="text-sm font-medium text-slate-300">
                        / <AnimatedNumber value={pulseSummary.teamTarget} durationMs={280} />
                      </span>
                    </div>
                  </div>
                  <div className="ea-card-elevated rounded-xl px-4 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Team Target
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono text-[#0f2942] tabular-nums">
                      <AnimatedNumber value={pulseSummary.teamTarget} durationMs={280} pulseOnChange />
                    </div>
                  </div>
                  <div className="ea-card-elevated rounded-xl px-4 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Remaining
                    </div>
                    <div
                      className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                        pulseSummary.remaining === 0 && pulseSummary.teamTarget > 0
                          ? 'text-[#059669]'
                          : 'text-[#c81e1e]'
                      }`}
                    >
                      <AnimatedNumber value={pulseSummary.remaining} durationMs={280} pulseOnChange />
                    </div>
                  </div>
                  <div className="ea-card-elevated rounded-xl px-4 py-3 flex flex-col justify-between">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Progress
                      </span>
                      <AnimatedNumber
                        value={pulseSummary.completionPct}
                        formatter={(v) => `${Math.round(v)}%`}
                        durationMs={280}
                        pulseOnChange
                        className="text-lg font-bold font-mono text-[#0f2942] tabular-nums"
                      />
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full w-full origin-left rounded-full rk-bar-scale ${
                          pulseSummary.completionPct >= 100 ? 'bg-[#059669]' : 'bg-[#0f2942]'
                        }`}
                        style={{
                          transform: `scaleX(${Math.min(1, Math.max(0, pulseSummary.completionPct / 100))})`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Live recruiter roster */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {pulseSummary.rows.map((row) => (
                    <button
                      key={row.columnId}
                      type="button"
                      onClick={() => openCellEditor(row.columnId, pulseDateKey)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors rk-press ${getCellFlashClass(pulseDateKey, row.columnId)} ${
                        row.status === 'leave'
                          ? 'border-slate-200 bg-[#f9fafc] hover:border-slate-300'
                          : row.highlighted
                          ? 'border-amber-300 bg-[#fef3c7]/55 hover:bg-[#fef3c7]/80'
                          : row.isMet
                          ? 'border-emerald-200 bg-[#ecfdf5]/70 hover:bg-[#ecfdf5]'
                          : 'border-slate-200 bg-white hover:border-[#0f2942]/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {row.displayName}
                          </span>
                          {!row.isAccountJoined && (
                            <span title="Hidden from teammates until they sign up" className="text-slate-400">
                              <EyeOff className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {row.status === 'leave'
                            ? `Leave · Target ${row.effectiveTarget}`
                            : `${row.schedule.label}${
                                row.status === 'pending' ? ' · Not logged yet' : ''
                              }`}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        {row.status === 'leave' ? (
                          <span className="text-sm font-bold text-slate-600">L</span>
                        ) : (
                          <>
                            <span
                              className={`text-sm font-bold ${
                                row.isMet ? 'text-emerald-700' : 'text-[#0F2942]'
                              }`}
                            >
                              {row.doneCount}
                            </span>
                            <span className="text-xs text-slate-500"> / {row.effectiveTarget}</span>
                          </>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Header & Controls Toolbar */}
      <div className="ea-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0f2942]">
              CV Tracker &amp; Carry Forward
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600 tabular-nums">
              {isAdmin ? 'Admin view · All recruiters' : 'Personal view · Only your column is visible'} · Full Day {config.fullDayTarget} CVs · Half Day{' '}
              {config.halfDayTarget} CVs · Leave {config.leaveTarget === 0 ? 'L (0 target)' : `${config.leaveTarget} target`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'Mute sound cues' : 'Enable sound cues'}
                aria-pressed={soundEnabled}
                title={soundEnabled ? 'Sound cues ON' : 'Sound cues OFF'}
                className={`inline-flex items-center justify-center rounded-xl border p-2 text-xs font-semibold rk-press ${
                  soundEnabled
                    ? 'border-[#0f2942]/30 bg-[#eef3f8] text-[#0f2942]'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-[#f9fafc] hover:text-[#0f2942]'
                }`}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
            )}

            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={() => void handleUndo()}
                disabled={undoBusy}
                title="Undo last change (Ctrl/Cmd+Z)"
                aria-label="Undo last change"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0f2942]/40 hover:bg-[#f9fafc] disabled:opacity-50 rk-press"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => openFillDateModal(missingPastDates[0] || todayDateKey)}
                disabled={visibleColumns.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c81e1e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#a61717] disabled:opacity-50 rk-press"
              >
                <ListChecks className="h-3.5 w-3.5" />
                Fill Date
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={visibleRawColumns.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-[#f9fafc] disabled:opacity-50 rk-press"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openPanel('alerts')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold rk-press ${
                    adminPanel === 'alerts'
                      ? 'border-[#0f2942] bg-[#0f2942] text-white'
                      : unreadAlerts.length > 0
                      ? 'border-amber-300 bg-[#fef3c7]/70 text-amber-950 hover:bg-[#fef3c7]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#f9fafc]'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  Alerts
                  {unreadAlerts.length > 0 && (
                    <span className="tabular-nums font-bold">({unreadAlerts.length})</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('holidays')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold rk-press ${
                    adminPanel === 'holidays'
                      ? 'border-[#0f2942] bg-[#0f2942] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#f9fafc]'
                  }`}
                >
                  <CalendarOff className="h-3.5 w-3.5" />
                  Holidays
                  {holidays.length > 0 && (
                    <span className="tabular-nums">({holidays.length})</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('settings')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold rk-press ${
                    adminPanel === 'settings'
                      ? 'border-[#0f2942] bg-[#0f2942] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#f9fafc]'
                  }`}
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Target Rules
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('columns')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold rk-press ${
                    adminPanel === 'columns'
                      ? 'border-[#0f2942] bg-[#0f2942] text-white'
                      : missingTeamMembers.length > 0
                      ? 'border-amber-300 bg-[#fef3c7]/70 text-amber-950 hover:bg-[#fef3c7]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#f9fafc]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Columns &amp; Schedules
                  {missingTeamMembers.length > 0 && (
                    <span className="tabular-nums font-bold">(+{missingTeamMembers.length})</span>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Leaderboard-Style Month & Year Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div ref={monthPickerRef} className="relative">
              <div className="inline-flex items-center bg-[#0f2942] border border-[#163a5f] rounded-xl p-0.5 shrink-0">
                <button
                  type="button"
                  aria-label={selectedMonth === 'all' ? 'Previous year' : 'Previous month'}
                  onClick={() => shiftSelectedPeriod(-1)}
                  className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMonthPickerOpen((open) => !open)}
                  aria-expanded={monthPickerOpen}
                  title="Click to jump to any month or year"
                  className="px-2.5 py-1 text-xs font-semibold text-white font-display min-w-[118px] text-center whitespace-nowrap hover:bg-white/10 rounded-lg transition-colors"
                >
                  {selectedPeriodLabel}
                </button>
                <button
                  type="button"
                  aria-label={selectedMonth === 'all' ? 'Next year' : 'Next month'}
                  onClick={() => shiftSelectedPeriod(1)}
                  className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {monthPickerOpen && (
                <div className="absolute left-0 top-full mt-2 z-40 w-64 rounded-2xl border border-slate-200 bg-white ea-shadow-float p-3 space-y-2.5 rk-collapse-in">
                  {/* Year switcher */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <button
                      type="button"
                      aria-label="Previous year"
                      onClick={() => setSelectedYear((y) => Math.max(2020, y - 1))}
                      className="rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="text-sm font-bold text-[#0F2942] tabular-nums">
                      {selectedYear}
                    </span>
                    <button
                      type="button"
                      aria-label="Next year"
                      onClick={() => setSelectedYear((y) => Math.min(2099, y + 1))}
                      className="rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {/* 12-Month Grid */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {MONTH_OPTIONS.filter((m) => m.value !== 'all').map((m) => {
                      const isActive = selectedMonth === m.value;
                      return (
                        <button
                          key={String(m.value)}
                          type="button"
                          onClick={() => {
                            setSelectedMonth(m.value);
                            setMonthPickerOpen(false);
                          }}
                          className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                            isActive
                              ? 'bg-[#0F2942] text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {m.label.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer shortcuts */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMonth('all');
                        setMonthPickerOpen(false);
                      }}
                      className={`flex-1 rounded-md px-2 py-1 text-[11px] font-semibold border transition-colors ${
                        selectedMonth === 'all'
                          ? 'border-[#0F2942] bg-[#0F2942] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      All {selectedYear}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedYear(defaultYear);
                        setSelectedMonth(defaultMonth);
                        setMonthPickerOpen(false);
                      }}
                      className="flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-slate-50"
                    >
                      Current Month
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={() => {
                  setSelectedYear(defaultYear);
                  setSelectedMonth(defaultMonth);
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#0F2942] hover:bg-slate-100 rk-press"
              >
                Current Month
              </button>
            )}
          </div>

          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#FEF08A] border border-amber-300" />
              Holiday (Sun / 2nd &amp; 4th Sat / Custom)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#FEF9C3] border border-amber-300" />
              Temp Half Day (HD)
            </span>
            {isAdmin && (
              <span className="text-slate-400">Tip: click any date to fill row or toggle holiday</span>
            )}
          </div>
        </div>
      </div>

      {/* Fast Inline Quick Log Today Bar */}
      {loaded && !liveToday.isHoliday && activeQuickColumn && (
        <section
          aria-label="Quick log today"
          className="ea-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wide text-[#0F2942]">
              Quick Log Today
            </span>
            {isAdmin && visibleColumns.length > 1 ? (
              <select
                aria-label="Select recruiter to quick log"
                value={activeQuickColumn.columnId}
                onChange={(e) => setQuickColId(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#0F2942] focus:outline-none"
              >
                {visibleColumns.map((item) => {
                  const row = liveToday.rows.find((r) => r.columnId === item.column.columnId);
                  const suffix =
                    row?.status === 'pending'
                      ? ' (pending)'
                      : row?.status === 'leave'
                      ? ' (Leave)'
                      : ` (${row?.doneCount ?? 0}/${row?.effectiveTarget ?? 0})`;
                  return (
                    <option key={item.column.columnId} value={item.column.columnId}>
                      {item.column.displayName}
                      {suffix}
                    </option>
                  );
                })}
              </select>
            ) : (
              <span className="text-xs font-bold text-slate-900">
                {activeQuickColumn.displayName}
              </span>
            )}
            <span className="text-[11px] text-slate-500 tabular-nums">
              Target {activeQuickSchedule?.target ?? config.fullDayTarget} CVs ({formatShortSheetDate(todayDateKey)})
            </span>
            {(sessionCombo > 0 || todayFillProgress.totalTrackable > 0) && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold font-mono tabular-nums ${
                  todayFillProgress.isComplete
                    ? 'border-emerald-200 bg-[#ecfdf5] text-[#059669]'
                    : sessionCombo >= 3
                    ? 'border-amber-200 bg-[#fef3c7]/80 text-[#b45309]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {sessionCombo > 0 && <Flame className="h-3 w-3 shrink-0" />}
                <span>
                  {sessionCombo > 0 ? `${sessionCombo} in a row · ` : ''}
                  {todayFillProgress.loggedCount + todayFillProgress.leaveCount}/{todayFillProgress.totalTrackable} logged
                </span>
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQuickSave();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            {/* One-tap presets */}
            <div className="flex items-center gap-1">
              {quickPresets.map((preset) => {
                const isSelected = quickStatus === 'logged' && quickDoneStr === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={savingQuick}
                    onClick={() => handleQuickSave({ status: 'logged', doneCount: preset })}
                    className={`min-w-8 rounded-md border px-2 py-1.5 text-xs font-bold tabular-nums transition-colors rk-press ${
                      isSelected
                        ? 'border-[#0F2942] bg-[#0F2942] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#0F2942]/40 hover:bg-slate-100'
                    }`}
                    title={`Tap to save ${preset} CVs immediately`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            {/* Stepper + numeric input */}
            <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
              <button
                type="button"
                aria-label="Decrease CV count"
                disabled={savingQuick}
                onClick={() => {
                  setQuickStatus('logged');
                  const cur = quickDoneStr.trim() === '' ? 0 : Number(quickDoneStr) || 0;
                  setQuickDoneStr(String(Math.max(0, cur - 1)));
                }}
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_CF_TARGET}
                placeholder="CVs"
                value={quickStatus === 'leave' ? '' : quickDoneStr}
                disabled={savingQuick}
                onChange={(e) => {
                  setQuickStatus('logged');
                  setQuickDoneStr(e.target.value);
                }}
                className="w-12 border-x border-slate-200 px-1.5 py-1.5 text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase CV count"
                disabled={savingQuick}
                onClick={() => {
                  setQuickStatus('logged');
                  const cur = quickDoneStr.trim() === '' ? 0 : Number(quickDoneStr) || 0;
                  setQuickDoneStr(
                    String(Math.min(VALIDATION_LIMITS.MAX_CF_TARGET, cur + 1))
                  );
                }}
                className="px-2 py-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={savingQuick}
              onClick={() => handleQuickSave({ status: 'leave', doneCount: 0 })}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold rk-press ${
                quickStatus === 'leave'
                  ? 'border-[#0F2942] bg-[#0F2942] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              title="Mark Leave (L) for today"
            >
              L
            </button>

            <button
              type="submit"
              disabled={savingQuick}
              className="rounded-md bg-[#0F2942] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
            >
              {savingQuick ? 'Saving…' : isAdmin ? 'Save & Next' : 'Save'}
            </button>
          </form>
        </section>
      )}

      {/* Admin Panel: Check-In Alerts */}
      {isAdmin && adminPanel === 'alerts' && (
        <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-3 rk-collapse-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">
                Return-from-Leave Check-In Alerts
              </h3>
              <p className="text-xs text-slate-500">
                Auto-applied entries reported by returning recruiters when they check in.
              </p>
            </div>
            {unreadAlerts.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onMarkAllAlertsRead(unreadAlerts.map((a) => a.alertId));
                    showToast('ok', 'Marked all alerts as read.');
                  } catch (err) {
                    showToast('err', err instanceof Error ? err.message : 'Could not mark alerts read.');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rk-press"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark All Read
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No check-in alerts yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {alerts.slice(0, 40).map((alert) => {
                const isUnread = alert.status === 'unread';
                return (
                  <div
                    key={alert.alertId}
                    className={`flex flex-wrap items-center justify-between gap-3 py-2.5 px-2 rounded-lg ${
                      isUnread ? 'bg-amber-50/70' : ''
                    }`}
                  >
                    <div className="min-w-0 text-xs">
                      <div className="font-semibold text-slate-900">
                        {alert.memberName} · {formatReadableDate(alert.dateKey)}
                      </div>
                      <div className="text-slate-600 mt-0.5 tabular-nums">
                        Reported:{' '}
                        <span className="font-semibold text-[#0F2942]">
                          {alert.reportedStatus === 'leave'
                            ? 'Leave (L)'
                            : alert.reportedStatus === 'half'
                            ? `Half Day · ${alert.doneCount} CVs`
                            : `Full Day · ${alert.doneCount} CVs`}
                        </span>
                        {alert.note ? ` · "${alert.note}"` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCellEditor(alert.columnId, alert.dateKey)}
                        className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 rk-press"
                      >
                        Edit Entry
                      </button>
                      {isUnread && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onMarkAlertRead(alert.alertId);
                            } catch (err) {
                              showToast('err', err instanceof Error ? err.message : 'Could not mark alert read.');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded bg-[#0F2942] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#163A5F] rk-press"
                        >
                          <Check className="h-3 w-3" />
                          Mark Read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Admin Panel: Custom Holidays */}
      {isAdmin && adminPanel === 'holidays' && (
        <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-4 rk-collapse-in">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">Company &amp; Custom Holidays</h3>
              <p className="text-xs text-slate-500">
                Marked holidays turn yellow across the sheet, set today&apos;s team target to 0, and are skipped by the Leave Check-In popup.
              </p>
            </div>
            {!todayIsMarkedHoliday && (
              <button
                type="button"
                onClick={async () => {
                  const defaultLabel = todayDateKey.endsWith('-12-25')
                    ? 'Christmas'
                    : 'Company Holiday';
                  setSavingHoliday(true);
                  try {
                    await onSaveHoliday({ dateKey: todayDateKey, label: defaultLabel });
                    showToast('ok', `Marked today (${formatShortSheetDate(todayDateKey)}) as ${defaultLabel}.`);
                  } catch (err) {
                    showToast('err', err instanceof Error ? err.message : 'Could not mark holiday.');
                  } finally {
                    setSavingHoliday(false);
                  }
                }}
                disabled={savingHoliday}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 rk-press"
              >
                Mark Today ({formatShortSheetDate(todayDateKey)}) Holiday
              </button>
            )}
          </div>

          <form
            onSubmit={handleSaveHolidaySubmit}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <label className="block text-xs font-medium text-slate-700">
              Holiday Date
              <input
                type="date"
                value={holidayDateDraft}
                onChange={(e) => setHolidayDateDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Holiday Label
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_CF_HOLIDAY_LABEL_LEN}
                placeholder="e.g. Christmas, Diwali, Office Off"
                value={holidayLabelDraft}
                onChange={(e) => setHolidayLabelDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <button
              type="submit"
              disabled={savingHoliday}
              className="rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
            >
              {savingHoliday ? 'Saving…' : 'Save Holiday'}
            </button>
          </form>

          {holidays.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No custom holidays marked yet. Sundays and 2nd/4th Saturdays are always automatic holidays.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {holidays.map((h) => (
                <div
                  key={h.dateKey}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#FEF08A] border border-amber-400" />
                    <span className="font-bold text-[#0F2942]">
                      {formatReadableDate(h.dateKey)}
                    </span>
                    <span className="text-slate-600">· {h.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onDeleteHoliday(h.dateKey);
                        showToast('ok', `Removed holiday ${formatShortSheetDate(h.dateKey)}.`);
                      } catch (err) {
                        showToast('err', err instanceof Error ? err.message : 'Could not remove holiday.');
                      }
                    }}
                    className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-[#C81E1E]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Admin Panel: Target Rules */}
      {isAdmin && adminPanel === 'settings' && (
        <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-4 rk-collapse-in">
          <div>
            <h3 className="text-sm font-bold text-[#0F2942]">Admin Target Rules</h3>
            <p className="text-xs text-slate-500">
              Changes immediately update every working day&apos;s daily shortfall and today&apos;s live team target.
            </p>
          </div>
          <form
            onSubmit={handleSaveSettingsSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <label className="block text-xs font-medium text-slate-700">
              Full Day Target
              <input
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_CF_TARGET}
                value={fullTargetDraft}
                onChange={(e) => setFullTargetDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Half Day Target
              <input
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_CF_TARGET}
                value={halfTargetDraft}
                onChange={(e) => setHalfTargetDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Leave Day Target (0 = L | L)
              <input
                type="number"
                min={0}
                max={VALIDATION_LIMITS.MAX_CF_TARGET}
                value={leaveTargetDraft}
                onChange={(e) => setLeaveTargetDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Tracking Start Date
              <input
                type="date"
                value={startDateDraft}
                onChange={(e) => setStartDateDraft(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                required
              />
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
            >
              {savingSettings ? 'Saving…' : 'Save Rules'}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-xl">
              <p className="text-xs font-bold text-[#0F2942]">
                Welcome Back Leave Check-In Popup
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                When ON, recruiters returning with blank past working days are asked whether they were on leave or want to log CVs. Turn OFF to hide this popup for everyone until re-enabled. Saved in Firebase.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.leaveCheckInEnabled}
              aria-label="Toggle Welcome Back Leave Check-In popup"
              disabled={togglingCheckIn}
              onClick={handleToggleLeaveCheckInClick}
              className={`inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-60 rk-press ${
                config.leaveCheckInEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  config.leaveCheckInEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    config.leaveCheckInEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>
                {togglingCheckIn
                  ? 'Saving…'
                  : config.leaveCheckInEnabled
                  ? 'ON (Default)'
                  : 'OFF'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Admin Panel: Columns & Schedules */}
      {isAdmin && adminPanel === 'columns' && (
        <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-5 rk-collapse-in">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">
                Recruiter Columns &amp; Work Schedules
              </h3>
              <p className="text-xs text-slate-500">
                New signups automatically get their own column. Set permanent Full Day ({config.fullDayTarget}) or Half Day ({config.halfDayTarget}), or add temporary half-day ranges.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncTeamClick}
              disabled={syncingTeam}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold rk-press ${
                missingTeamMembers.length > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingTeam ? 'animate-spin' : ''}`} />
              {syncingTeam
                ? 'Syncing…'
                : missingTeamMembers.length > 0
                ? `Add Missing Team (${missingTeamMembers.map((m) => m.displayName).join(', ')})`
                : 'Sync Team Members'}
            </button>
          </div>

          {/* Add Column Form */}
          <form
            onSubmit={handleAddColumnSubmit}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <label className="block text-xs font-medium text-slate-700">
              Display Name
              <input
                type="text"
                maxLength={80}
                placeholder="e.g. Riya"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Link Account (optional)
              <select
                value={newColAccountId}
                onChange={(e) => setNewColAccountId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="">Wait for signup</option>
                {workspaceProfiles.map((p) => (
                  <option key={p.accountId} value={p.accountId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Permanent Schedule
              <select
                value={newColSchedule}
                onChange={(e) =>
                  setNewColSchedule(e.target.value === 'half' ? 'half' : 'full')
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="full">Full Day ({config.fullDayTarget})</option>
                <option value="half">Half Day ({config.halfDayTarget})</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Start Date
              <input
                type="date"
                value={newColStartDate}
                onChange={(e) => setNewColStartDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={addingCol}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] px-3 py-2 text-xs font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingCol ? 'Adding…' : 'Add Column'}
            </button>
          </form>

          {/* Existing Columns List */}
          <div className="space-y-3">
            {visibleColumns.map((item) => {
              const col = item.column;
              const draft = rangeDraftByCol[col.columnId] || {
                startDate: '',
                endDate: '',
                note: '',
              };
              return (
                <div
                  key={col.columnId}
                  className="rounded-lg border border-slate-200 p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F2942]">
                        {col.displayName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {item.isAccountJoined ? 'Joined' : 'Awaiting signup (hidden from team)'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-md border border-slate-200 overflow-hidden text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onUpdateColumn({
                                columnId: col.columnId,
                                scheduleMode: 'full',
                              });
                            } catch (err) {
                              showToast('err', err instanceof Error ? err.message : 'Could not update schedule.');
                            }
                          }}
                          className={`px-2.5 py-1 font-semibold ${
                            col.scheduleMode === 'full'
                              ? 'bg-[#0F2942] text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Full ({config.fullDayTarget})
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onUpdateColumn({
                                columnId: col.columnId,
                                scheduleMode: 'half',
                              });
                            } catch (err) {
                              showToast('err', err instanceof Error ? err.message : 'Could not update schedule.');
                            }
                          }}
                          className={`px-2.5 py-1 font-semibold ${
                            col.scheduleMode === 'half'
                              ? 'bg-amber-600 text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Half ({config.halfDayTarget})
                        </button>
                      </div>

                      <select
                        aria-label={`Link account for ${col.displayName}`}
                        value={col.linkedAccountId || ''}
                        onChange={async (e) => {
                          const nextAccountId = e.target.value;
                          try {
                            await onUpdateColumn({
                              columnId: col.columnId,
                              linkedAccountId: nextAccountId,
                            });
                          } catch (err) {
                            showToast('err', err instanceof Error ? err.message : 'Could not link account.');
                          }
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
                      >
                        <option value="">Unlinked</option>
                        {workspaceProfiles.map((p) => (
                          <option key={p.accountId} value={p.accountId}>
                            {p.name}
                          </option>
                        ))}
                      </select>

                      {pendingDeleteColId === col.columnId ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onDeleteColumn(col.columnId);
                                setPendingDeleteColId(null);
                                showToast('ok', `Deleted column ${col.displayName}.`);
                              } catch (err) {
                                showToast('err', err instanceof Error ? err.message : 'Could not delete column.');
                              }
                            }}
                            className="rounded bg-[#C81E1E] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#A61717]"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteColId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteColId(col.columnId)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#C81E1E]"
                          title={`Remove ${col.displayName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Temp Half-Day Date Ranges */}
                  <div className="border-t border-slate-100 pt-2.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Temporary Half-Day Date Ranges ({config.halfDayTarget} CVs/day)
                    </div>
                    {(col.tempHalfDayRanges || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {col.tempHalfDayRanges.map((r, idx) => (
                          <div
                            key={`${r.startDate}-${r.endDate}-${idx}`}
                            className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-[#FEF9C3] px-2.5 py-1 text-[11px] text-amber-950 tabular-nums"
                          >
                            <span className="font-semibold">
                              {formatShortSheetDate(r.startDate)} – {formatShortSheetDate(r.endDate)}
                            </span>
                            {r.note && <span>· {r.note}</span>}
                            <button
                              type="button"
                              onClick={() => handleRemoveTempRange(col, idx)}
                              className="text-amber-800 hover:text-red-700"
                              aria-label="Remove half-day range"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        aria-label="Temp half-day start date"
                        value={draft.startDate}
                        onChange={(e) =>
                          setRangeDraftByCol((prev) => ({
                            ...prev,
                            [col.columnId]: { ...draft, startDate: e.target.value },
                          }))
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                      <span className="text-xs text-slate-400">to</span>
                      <input
                        type="date"
                        aria-label="Temp half-day end date"
                        value={draft.endDate}
                        onChange={(e) =>
                          setRangeDraftByCol((prev) => ({
                            ...prev,
                            [col.columnId]: { ...draft, endDate: e.target.value },
                          }))
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        placeholder="Note (optional)"
                        value={draft.note}
                        onChange={(e) =>
                          setRangeDraftByCol((prev) => ({
                            ...prev,
                            [col.columnId]: { ...draft, note: e.target.value },
                          }))
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs w-40"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddTempRange(col)}
                        className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100 rk-press"
                      >
                        + Add Range
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Loading / Empty State */}
      {!loaded || seeding ? (
        <div className="ea-card rounded-2xl p-10 text-center space-y-2">
          <div className="mx-auto h-5 w-5 rounded-full border-2 border-[#0f2942] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-[#0f2942]">
            {seeding
              ? 'Loading December 2026 Carry Forward sheet…'
              : 'Syncing Carry Forward sheet…'}
          </p>
        </div>
      ) : visibleColumns.length === 0 ? (
        <div className="ea-card rounded-2xl p-10 text-center space-y-2">
          <h3 className="text-base font-bold text-[#0f2942]">No visible recruiter columns yet</h3>
          <p className="text-sm text-slate-600">
            Columns become visible to teammates as soon as they sign in or an admin opens the Carry Forward tab.
          </p>
        </div>
      ) : (
        <>
          {/* Period Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
            {visibleColumns.map((item) => {
              const summary = sheet.summariesByColumnId[item.column.columnId];
              if (!summary) return null;
              return (
                <div
                  key={item.column.columnId}
                  className="ea-card rounded-xl px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold text-[#0f2942]">
                      {item.column.displayName}
                    </span>
                    {item.column.scheduleMode === 'half' && (
                      <span className="text-[10px] font-semibold text-[#b45309] bg-[#fef3c7] px-1.5 py-0.5 rounded-full">Half</span>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-2 tabular-nums font-mono">
                    <div>
                      <AnimatedNumber
                        value={summary.totalDone}
                        durationMs={280}
                        pulseOnChange
                        className="text-lg font-bold text-slate-900"
                      />
                      <span className="text-[10px] text-slate-500 ml-1">CVs</span>
                    </div>
                    <div className="text-right">
                      <AnimatedNumber
                        value={summary.totalShortfall}
                        durationMs={280}
                        pulseOnChange
                        className={`text-sm font-bold ${summary.totalShortfall > 0 ? 'text-[#c81e1e]' : 'text-[#059669]'}`}
                      />
                      <span className="text-[10px] text-slate-500 ml-1">CF</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full w-full origin-left rounded-full rk-bar-scale ${
                        summary.totalTarget > 0 && summary.totalDone >= summary.totalTarget
                          ? 'bg-[#059669]'
                          : 'bg-[#0f2942]'
                      }`}
                      style={{
                        transform: `scaleX(${
                          summary.totalTarget > 0
                            ? Math.min(1, Math.max(0, summary.totalDone / summary.totalTarget))
                            : 0
                        })`,
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {summary.leaveDays}L · {summary.halfDays}HD
                    {summary.missedDays > 0 ? ` · ${summary.missedDays} blank` : ''}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Single-Recruiter Sheet */}
          <div className="md:hidden ea-card rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#f9fafc] px-3.5 py-2.5">
              <label className="text-xs font-semibold text-[#0f2942] shrink-0">Recruiter</label>
              {visibleColumns.length > 1 ? (
                <select
                  value={activeMobileColumnId}
                  onChange={(e) => setMobileColumnId(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900"
                >
                  {visibleColumns.map((item) => (
                    <option key={item.column.columnId} value={item.column.columnId}>
                      {item.column.displayName}
                      {item.column.scheduleMode === 'half' ? ' (Half)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-sm font-bold text-[#0f2942]">
                  {mobileColumnItem?.column.displayName}
                  {mobileColumnItem?.column.scheduleMode === 'half' ? ' (Half)' : ''}
                </span>
              )}
            </div>
            {mobileColumnItem && (
              <div className="overflow-x-auto ea-scroll">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#e6eef6] text-[#0f2942] border-b border-slate-300">
                      <th className="py-2.5 px-3 text-left font-bold">Date</th>
                      <th className="py-2.5 px-3 text-center font-bold">
                        {mobileColumnItem.column.displayName}
                      </th>
                      <th className="py-2.5 px-3 text-center font-bold">
                        Carry forward
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row) => {
                      if (row.isHoliday) {
                        return (
                          <tr
                            key={row.dateKey}
                            className="bg-[#fef3c7] border-b border-amber-300 text-amber-950 font-semibold"
                          >
                            <td className="py-1.5 px-3 whitespace-nowrap">{row.dateLabel}</td>
                            <td className="py-1.5 px-3 text-center" colSpan={2}>
                              {row.holidayLabel}
                            </td>
                          </tr>
                        );
                      }
                      const cell = row.cellsByColumnId[mobileColumnItem.column.columnId];
                      const editable = canEditColumn(mobileColumnItem);
                      const isToday = row.dateKey === todayDateKey;
                      const mobileFlash = getCellFlashClass(
                        row.dateKey,
                        mobileColumnItem.column.columnId
                      );
                      return (
                        <tr
                          key={row.dateKey}
                          className={`border-b border-slate-200 ${
                            isToday ? 'bg-[#eef3f8]/70' : 'bg-white'
                          }`}
                        >
                          <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                            {row.dateLabel}
                          </td>
                          <td
                            className={`p-0 text-center font-semibold ${mobileFlash} ${
                              cell?.highlighted ? 'bg-[#FEF9C3]' : ''
                            } ${cell?.status === 'leave' ? 'text-slate-600' : 'text-slate-900'}`}
                          >
                            {editable ? (
                              <button
                                type="button"
                                data-cf-cell={`${row.dateKey}__${mobileColumnItem.column.columnId}`}
                                onClick={() =>
                                  openCellEditor(mobileColumnItem.column.columnId, row.dateKey)
                                }
                                onKeyDown={(e) =>
                                  handleMatrixCellKeyDown(
                                    e,
                                    mobileColumnItem.column.columnId,
                                    row.dateKey
                                  )
                                }
                                className="w-full h-full min-h-[34px] py-2 px-3 text-center font-semibold active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F2942]"
                              >
                                {cell?.doneDisplay}
                                {cell?.schedule.isTempHalfDay && cell?.status !== 'leave' && (
                                  <span className="ml-1 text-[9px] font-bold text-[#b45309]">HD</span>
                                )}
                              </button>
                            ) : (
                              <div className="py-2 px-3">
                                {cell?.doneDisplay}
                                {cell?.schedule.isTempHalfDay && cell?.status !== 'leave' && (
                                  <span className="ml-1 text-[9px] font-bold text-[#b45309]">HD</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td
                            onClick={() =>
                              editable && openCellEditor(mobileColumnItem.column.columnId, row.dateKey)
                            }
                            className={`py-2 px-3 text-center font-semibold ${
                              editable ? 'cursor-pointer active:bg-slate-100' : ''
                            } ${
                              cell?.highlighted ? 'bg-[#FEF9C3]' : ''
                            } ${
                              cell?.dailyShortfall && cell.dailyShortfall > 0
                                ? 'text-[#c81e1e]'
                                : 'text-[#059669]'
                            }`}
                          >
                            {cell?.carryForwardDisplay}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Desktop Paired Matrix Matching Excel Screenshot */}
          <div ref={desktopMatrixRef} className="hidden md:block ea-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto max-h-[72vh] overflow-y-auto ea-scroll">
              <table className="w-full border-collapse text-xs tabular-nums">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-[#e6eef6] text-[#0f2942]">
                    <th className="sticky left-0 z-30 bg-[#e6eef6] border-b border-r border-slate-300 px-3 py-2.5 text-left font-bold whitespace-nowrap min-w-[92px]">
                      Date
                    </th>
                    {visibleColumns.map((item) => {
                      const editable = canEditColumn(item);
                      return (
                        <React.Fragment key={item.column.columnId}>
                          <th className="border-b border-r border-slate-300 px-2.5 py-2.5 text-center font-bold whitespace-nowrap min-w-[76px]">
                            <div className="inline-flex items-center justify-center gap-1">
                              <span>{item.column.displayName}</span>
                              {!editable && session && (
                                <span title="Read-only column" className="text-slate-500">
                                  <Lock className="h-3 w-3" />
                                </span>
                              )}
                              {isAdmin && !item.isAccountJoined && (
                                <span
                                  title="Hidden from non-admins until they create an account"
                                  className="text-slate-600"
                                >
                                  <EyeOff className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                            {item.column.scheduleMode === 'half' && (
                              <div className="text-[10px] font-medium text-[#b45309]">
                                Half ({config.halfDayTarget})
                              </div>
                            )}
                            {isAdmin && !item.isAccountJoined && (
                              <div className="text-[9px] font-medium text-slate-600">
                                Awaiting signup
                              </div>
                            )}
                          </th>
                          <th className="border-b border-r border-slate-300 px-2 py-2.5 text-center font-bold leading-tight min-w-[82px]">
                            <div>Carry forward</div>
                            <div>{item.column.displayName}</div>
                          </th>
                        </React.Fragment>
                      );
                    })}
                    {isAdmin && (
                      <th className="border-b border-slate-300 bg-[#0f2942] text-white px-2.5 py-2.5 text-center font-bold leading-tight min-w-[82px]">
                        <div>Total</div>
                        <div className="text-[10px] font-medium text-slate-300">Done / Tgt</div>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((row) => {
                    if (row.isHoliday) {
                      return (
                        <tr key={row.dateKey} className="bg-[#fef3c7]/90">
                          <td
                            onClick={() => isAdmin && openHolidayEditorForDate(row.dateKey)}
                            title={isAdmin ? 'Click to edit or remove holiday' : undefined}
                            className={`sticky left-0 z-10 bg-[#fef3c7] border-b border-r border-amber-300 px-3 py-1.5 font-semibold text-amber-950 whitespace-nowrap ${
                              isAdmin ? 'cursor-pointer hover:underline' : ''
                            }`}
                          >
                            {row.dateLabel}
                          </td>
                          <td
                            colSpan={visibleColumns.length * 2 + (isAdmin ? 1 : 0)}
                            className="border-b border-amber-300 px-3 py-1.5 text-left font-bold text-amber-950"
                          >
                            {row.holidayLabel}
                            {row.isCustomHoliday && (
                              <span className="ml-2 text-[10px] font-medium text-[#b45309]">
                                (Custom Holiday)
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    }

                    const isToday = row.dateKey === todayDateKey;
                    return (
                      <tr
                        key={row.dateKey}
                        className={isToday ? 'bg-[#eef3f8]/45' : 'bg-white hover:bg-[#f9fafc]'}
                      >
                        <td
                          className={`sticky left-0 z-10 border-b border-r border-slate-200 px-3 py-1.5 font-semibold whitespace-nowrap ${
                            isToday ? 'bg-[#eef3f8] text-[#0f2942]' : 'bg-white text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => isAdmin && openHolidayEditorForDate(row.dateKey)}
                              title={isAdmin ? 'Click to mark this date as a holiday' : undefined}
                              className={isAdmin ? 'cursor-pointer hover:text-[#c81e1e] text-left' : 'cursor-default text-left'}
                            >
                              {row.dateLabel}
                              {isToday && (
                                <span className="ml-1.5 text-[9px] font-bold uppercase text-[#c81e1e]">
                                  Today
                                </span>
                              )}
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => openFillDateModal(row.dateKey)}
                                title={`Fill all recruiters for ${row.dateLabel}`}
                                className="rounded px-1 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-slate-200 hover:text-[#0F2942]"
                              >
                                Fill
                              </button>
                            )}
                          </div>
                        </td>
                        {visibleColumns.map((item, colIdx) => {
                          const cell = row.cellsByColumnId[item.column.columnId];
                          const editable = canEditColumn(item);
                          const isHighlighted = Boolean(cell?.highlighted);
                          const cellBg = isHighlighted
                            ? 'bg-[#FEF9C3]'
                            : cell?.status === 'leave'
                            ? 'bg-slate-50'
                            : '';
                          const flashClass = getCellFlashClass(row.dateKey, item.column.columnId);
                          const isRovingActive =
                            activeMatrixCell !== null
                              ? activeMatrixCell.dateKey === row.dateKey &&
                                activeMatrixCell.columnId === item.column.columnId
                              : row.dateKey ===
                                  (sheet.rows.find((r) => !r.isHoliday && r.dateKey === todayDateKey)?.dateKey ??
                                    sheet.rows.find((r) => !r.isHoliday)?.dateKey) &&
                                editable &&
                                colIdx ===
                                  visibleColumns.findIndex((vc) => canEditColumn(vc));

                          return (
                            <React.Fragment key={item.column.columnId}>
                              <td
                                className={`border-b border-r border-slate-300 p-0 text-center font-medium ${cellBg} ${flashClass} ${
                                  cell?.status === 'leave'
                                    ? 'font-bold text-slate-700'
                                    : 'text-slate-900'
                                }`}
                              >
                                {editable ? (
                                  <button
                                    type="button"
                                    data-cf-cell={`${row.dateKey}__${item.column.columnId}`}
                                    tabIndex={isRovingActive ? 0 : -1}
                                    onFocus={() =>
                                      setActiveMatrixCell({
                                        dateKey: row.dateKey,
                                        columnId: item.column.columnId,
                                      })
                                    }
                                    onClick={() =>
                                      openCellEditor(item.column.columnId, row.dateKey)
                                    }
                                    onKeyDown={(e) =>
                                      handleMatrixCellKeyDown(e, item.column.columnId, row.dateKey)
                                    }
                                    title={
                                      cell?.entry?.note
                                        ? `${cell.entry.note} · Arrows navigate · 0-9/+/-/L/H/F`
                                        : 'Click or press Enter/0-9 · Arrows navigate · +/- nudge · L leave'
                                    }
                                    className="w-full h-full min-h-[28px] px-2 py-1.5 text-center cursor-pointer hover:bg-[#eef3f8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F2942] transition-colors"
                                  >
                                    <span>{cell?.doneDisplay}</span>
                                    {cell?.schedule.isTempHalfDay && cell?.status !== 'leave' && (
                                      <span className="ml-1 text-[9px] font-bold text-amber-800">
                                        HD
                                      </span>
                                    )}
                                  </button>
                                ) : (
                                  <div
                                    title={cell?.entry?.note || 'Read-only'}
                                    className="px-2 py-1.5"
                                  >
                                    <span>{cell?.doneDisplay}</span>
                                    {cell?.schedule.isTempHalfDay && cell?.status !== 'leave' && (
                                      <span className="ml-1 text-[9px] font-bold text-amber-800">
                                        HD
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td
                                onClick={() =>
                                  openCellEditor(item.column.columnId, row.dateKey)
                                }
                                className={`border-b border-r border-slate-300 px-2 py-1.5 text-center font-semibold font-mono ${cellBg} ${
                                  editable
                                    ? 'cursor-pointer hover:ring-1 hover:ring-inset hover:ring-[#0F2942]/40'
                                    : ''
                                } ${
                                  cell?.status === 'leave'
                                    ? 'text-slate-700'
                                    : cell?.dailyShortfall && cell.dailyShortfall > 0
                                    ? 'text-[#C81E1E]'
                                    : 'text-[#059669]'
                                }`}
                              >
                                {cell?.carryForwardDisplay}
                              </td>
                            </React.Fragment>
                          );
                        })}
                        {isAdmin && (() => {
                          const progress = computeDayFillProgress(row, visibleRawColumns);
                          const hasAny = progress.loggedCount > 0 || progress.leaveCount > 0;
                          const isDayMet = progress.rowTarget > 0 && progress.rowDone >= progress.rowTarget;
                          return (
                            <td
                              onClick={() => setPulseDateKey(row.dateKey)}
                              title={`Click to inspect ${row.dateLabel} · ${progress.loggedCount + progress.leaveCount}/${progress.totalTrackable} logged`}
                              className={`border-b border-slate-300 px-2.5 py-1.5 text-center font-bold cursor-pointer whitespace-nowrap hover:bg-blue-100/70 ${
                                isToday ? 'bg-blue-100/70 text-[#0F2942]' : 'bg-slate-50 text-[#0F2942]'
                              }`}
                            >
                              {hasAny ? (
                                <div className="space-y-1 min-w-[60px]">
                                  <div className={`font-mono ${isDayMet ? 'text-[#059669]' : 'text-[#0F2942]'}`}>
                                    {progress.rowDone}
                                    <span className="font-medium text-slate-400"> / {progress.rowTarget}</span>
                                  </div>
                                  <div className="h-1 w-full rounded-full bg-slate-200 overflow-hidden">
                                    <div
                                      className={`h-full w-full origin-left rounded-full rk-bar-scale ${
                                        progress.isComplete ? 'bg-[#059669]' : 'bg-[#0F2942]'
                                      }`}
                                      style={{ transform: `scaleX(${progress.ratio})` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="font-normal text-slate-400">—</span>
                              )}
                            </td>
                          );
                        })()}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Cell Editor Modal */}
      <AnimatePresence>
        {editorTarget && activeEditorColumn && (
          <motion.div
            key="cf-cell-editor-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
            onClick={() => !savingCell && setEditorTarget(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cf-cell-editor-title"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 8,
                scale: 0.97,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white ea-shadow-float overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-[#0f2942] text-white">
                <div>
                  <h3 id="cf-cell-editor-title" className="text-sm font-bold">
                    {editorTarget.displayName}
                  </h3>
                  <p className="text-xs text-slate-200 tabular-nums">
                    {formatReadableDate(editorTarget.dateKey)} · Target {activeEditorEffectiveTarget}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorTarget(null)}
                  className="rounded p-1 text-white/80 hover:text-white"
                  aria-label="Close editor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEditor} className="p-5 space-y-4">
                {/* Status toggle */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditStatus('logged')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold rk-press ${
                      editStatus === 'logged'
                        ? 'border-[#0F2942] bg-[#0F2942] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    CVs Done
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStatus('leave')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold rk-press ${
                      editStatus === 'leave'
                        ? 'border-[#C81E1E] bg-[#C81E1E] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Mark Leave (L)
                  </button>
                </div>

                {editStatus === 'logged' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {editorQuickPresets.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setEditDoneStr(String(n))}
                          className={`h-9 min-w-9 px-2 rounded-lg border text-sm font-bold font-mono tabular-nums rk-press ${
                            Number(editDoneStr) === n
                              ? 'border-[#0F2942] bg-[#0F2942] text-white'
                              : n === activeEditorEffectiveTarget && activeEditorEffectiveTarget > 0
                              ? 'border-emerald-300 bg-[#ecfdf5] text-[#059669] hover:bg-emerald-100'
                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <label className="block text-xs font-medium text-slate-700">
                      CVs Completed
                      <input
                        ref={editorDoneInputRef}
                        type="number"
                        min={0}
                        max={VALIDATION_LIMITS.MAX_CF_TARGET}
                        value={editDoneStr}
                        onChange={(e) => setEditDoneStr(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0F2942] focus:outline-none"
                        required
                      />
                    </label>
                  </div>
                )}

                {/* Day Mode (Auto / Half / Full) */}
                {editStatus === 'logged' && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-700">Shift for this day</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'auto', label: 'Auto' },
                          { id: 'half', label: `Half (${config.halfDayTarget})` },
                          { id: 'full', label: `Full (${config.fullDayTarget})` },
                        ] as Array<{ id: CarryForwardDayMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEditDayMode(opt.id)}
                          className={`rounded-md border px-2 py-1.5 text-xs font-semibold rk-press ${
                            editDayMode === opt.id
                              ? 'border-amber-500 bg-amber-50 text-amber-950'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="block text-xs font-medium text-slate-700">
                  Note (optional)
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_CF_NOTE_LEN}
                    placeholder="Optional context…"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </label>

                {/* Admin-only overrides */}
                {isAdmin && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Admin Overrides
                    </div>
                    <label className="block text-xs font-medium text-slate-700">
                      Custom target override (leave blank for automatic)
                      <input
                        type="number"
                        min={0}
                        max={VALIDATION_LIMITS.MAX_CF_TARGET}
                        placeholder="Auto"
                        value={editTargetOverrideStr}
                        onChange={(e) => setEditTargetOverrideStr(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums focus:border-[#0F2942] focus:outline-none"
                      />
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editHighlighted}
                        onChange={(e) => setEditHighlighted(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Highlight cell yellow (like temp half-day note)
                    </label>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {activeEditorExisting ? (
                    <button
                      type="button"
                      disabled={savingCell}
                      onClick={handleClearEditor}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-[#C81E1E] hover:border-red-200"
                    >
                      Clear Cell
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingCell}
                      onClick={() => setEditorTarget(null)}
                      className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingCell}
                      className="rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
                    >
                      {savingCell ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin One-Click Fill Date Row Modal */}
      <AnimatePresence>
        {isAdmin && fillDateKey && (
          <motion.div
            key="cf-fill-date-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
            onClick={() => !savingFillDate && setFillDateKey(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cf-fill-date-title"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 8,
                scale: 0.97,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
              className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white ea-shadow-float overflow-hidden flex flex-col max-h-[88vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 bg-[#f9fafc]">
                <div>
                  <h3 id="cf-fill-date-title" className="text-base font-bold text-[#0F2942]">
                    Fill Date — {formatReadableDate(fillDateKey)}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Enter/Arrows jump rows · L toggles Leave and advances · Blank fields stay untouched.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Choose date to fill"
                    value={fillDateKey}
                    onChange={(e) => handleChangeFillDate(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 tabular-nums focus:border-[#0F2942] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setFillDateKey(null)}
                    disabled={savingFillDate}
                    aria-label="Close Fill Date modal"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {fillDateHolidayInfo?.isHoliday && (
                <div className="bg-amber-50 border-b border-amber-200 px-5 py-2 text-xs text-amber-950 font-medium">
                  This date is currently marked as a holiday ({fillDateHolidayInfo.label}). Daily target is 0.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-slate-100 bg-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleMatchTargetFill}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-[#ecfdf5] px-2.5 py-1 text-[11px] font-semibold text-[#059669] hover:bg-emerald-100 rk-press"
                  >
                    <Target className="h-3 w-3" />
                    Match Target
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPrevDayFill}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#eef3f8] px-2.5 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-slate-200 rk-press"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Prev Day
                  </button>
                  <button
                    type="button"
                    onClick={handleFillBlanksAsZero}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 rk-press"
                  >
                    Fill Blanks → 0
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkAllFillLeave}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 rk-press"
                  >
                    Mark All Leave (L)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFillRows(buildInitialFillRowsForDate(fillDateKey))}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                  >
                    Reset
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {fillRowsToSave.length} {fillRowsToSave.length === 1 ? 'change' : 'changes'} ready
                </span>
              </div>

              {/* Live Impact Preview Strip */}
              {fillImpactPreview && !fillDateHolidayInfo?.isHoliday && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 border-b border-slate-200 bg-[#f9fafc] text-[11px] font-mono tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="text-slate-600">
                      Actual / Target:{' '}
                      <strong className="text-[#0F2942]">
                        <AnimatedNumber value={fillImpactPreview.projectedDone} durationMs={220} /> / {fillImpactPreview.totalTarget}
                      </strong>{' '}
                      <span className="text-slate-400">
                        (
                        <AnimatedNumber
                          value={fillImpactPreview.projectedPct}
                          formatter={(v) => `${Math.round(v)}%`}
                          durationMs={220}
                        />
                        )
                      </span>
                    </span>
                    <span className="text-slate-600">
                      Remaining:{' '}
                      <strong
                        className={
                          fillImpactPreview.remaining === 0 && fillImpactPreview.totalTarget > 0
                            ? 'text-[#059669]'
                            : 'text-[#0F2942]'
                        }
                      >
                        <AnimatedNumber value={fillImpactPreview.remaining} durationMs={220} />
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      {fillImpactPreview.completeCount}/{visibleRawColumns.length} accounted
                    </span>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-bold ${
                      fillImpactPreview.deltaShortfall < 0
                        ? 'border-emerald-200 bg-[#ecfdf5] text-[#059669]'
                        : fillImpactPreview.deltaShortfall > 0
                        ? 'border-red-200 bg-[#fef2f2] text-[#C81E1E]'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    {fillImpactPreview.deltaShortfall > 0 ? `+${fillImpactPreview.deltaShortfall}` : fillImpactPreview.deltaShortfall} CF
                  </span>
                </div>
              )}

              <form onSubmit={handleSaveFillDateSubmit} className="flex flex-col min-h-0 flex-1">
                <div className="overflow-y-auto divide-y divide-slate-100 px-5 py-1 flex-1">
                  {visibleColumns.map((item, rowIdx) => {
                    const col = item.column;
                    const draft = fillRows[col.columnId] || {
                      status: 'logged' as CarryForwardEntryStatus,
                      dayMode: 'auto' as CarryForwardDayMode,
                      doneStr: '',
                      dirty: false,
                    };
                    const existing = entryByDateCol.get(`${fillDateKey}__${col.columnId}`) || null;
                    const simulatedEntry: CarryForwardEntry | null = {
                      entryId: `${fillDateKey}__${col.columnId}`,
                      boardId: col.boardId,
                      dateKey: fillDateKey,
                      columnId: col.columnId,
                      status: draft.status,
                      dayMode: draft.dayMode,
                      doneCount:
                        draft.status === 'leave'
                          ? 0
                          : Math.max(0, Math.round(Number(draft.doneStr) || 0)),
                      targetOverride: existing?.targetOverride ?? -1,
                      highlighted: existing?.highlighted ?? false,
                      source: 'admin',
                      note: existing?.note ?? '',
                      updatedByAccountId: session.accountId,
                      isShared: true,
                      createdAt: existing?.createdAt as CarryForwardEntry['createdAt'],
                      updatedAt: existing?.updatedAt as CarryForwardEntry['updatedAt'],
                    };
                    const resolved = resolveDayTarget({
                      dateKey: fillDateKey,
                      member: col,
                      entry: simulatedEntry,
                      config,
                      isHoliday: Boolean(fillDateHolidayInfo?.isHoliday),
                    });
                    const previewCf =
                      draft.status === 'leave'
                        ? resolved.target > 0
                          ? String(resolved.target)
                          : 'L'
                        : draft.doneStr.trim() === ''
                        ? '—'
                        : String(Math.max(0, resolved.target - Math.max(0, Math.round(Number(draft.doneStr) || 0))));

                    return (
                      <div
                        key={col.columnId}
                        className={`py-2.5 flex flex-wrap items-center justify-between gap-3 ${
                          draft.dirty ? 'bg-blue-50/30 -mx-2 px-2 rounded-lg' : ''
                        }`}
                      >
                        <div className="min-w-[140px] flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-900">
                              {col.displayName}
                            </span>
                            {!item.isAccountJoined && (
                              <span title="Awaiting signup" className="text-slate-400">
                                <EyeOff className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {resolved.label} · Target {resolved.target}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`${col.displayName} day mode`}
                            value={draft.dayMode}
                            disabled={draft.status === 'leave'}
                            onChange={(e) => {
                              const nextMode = e.target.value as CarryForwardDayMode;
                              setFillRows((prev) => ({
                                ...prev,
                                [col.columnId]: {
                                  ...draft,
                                  dayMode: nextMode,
                                  dirty: isFillDraftDirty(draft.status, draft.doneStr),
                                },
                              }));
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 disabled:opacity-40"
                          >
                            <option value="auto">Auto</option>
                            <option value="full">Full ({config.fullDayTarget})</option>
                            <option value="half">Half ({config.halfDayTarget})</option>
                          </select>

                          <input
                            ref={(el) => {
                              fillInputRefs.current[col.columnId] = el;
                            }}
                            type="number"
                            min={0}
                            max={VALIDATION_LIMITS.MAX_CF_TARGET}
                            placeholder="Skip"
                            disabled={draft.status === 'leave'}
                            value={draft.status === 'leave' ? '' : draft.doneStr}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFillRows((prev) => ({
                                ...prev,
                                [col.columnId]: {
                                  ...draft,
                                  status: 'logged',
                                  doneStr: val,
                                  dirty: isFillDraftDirty('logged', val),
                                },
                              }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                e.preventDefault();
                                focusNextFillInput(rowIdx, 1);
                              } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                focusNextFillInput(rowIdx, -1);
                              } else if (e.key === 'l' || e.key === 'L') {
                                e.preventDefault();
                                setFillRows((prev) => ({
                                  ...prev,
                                  [col.columnId]: {
                                    ...draft,
                                    status: 'leave',
                                    doneStr: '0',
                                    dirty: true,
                                  },
                                }));
                                focusNextFillInput(rowIdx, 1);
                              }
                            }}
                            aria-label={`${col.displayName} CVs done`}
                            className="w-[72px] rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-sm font-bold font-mono text-slate-900 tabular-nums focus:border-[#0F2942] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />

                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus: CarryForwardEntryStatus =
                                draft.status === 'leave' ? 'logged' : 'leave';
                              const nextDoneStr = nextStatus === 'leave' ? '0' : '';
                              setFillRows((prev) => ({
                                ...prev,
                                [col.columnId]: {
                                  ...draft,
                                  status: nextStatus,
                                  doneStr: nextDoneStr,
                                  dirty: isFillDraftDirty(nextStatus, nextDoneStr),
                                },
                              }));
                            }}
                            className={`min-w-8 rounded-md border px-2 py-1.5 text-xs font-bold rk-press ${
                              draft.status === 'leave'
                                ? 'border-[#0F2942] bg-[#0F2942] text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                            title="Toggle Leave (L)"
                          >
                            L
                          </button>

                          <div className="w-12 text-right font-mono tabular-nums">
                            <div className="text-[9px] uppercase text-slate-400">CF</div>
                            <div
                              className={`text-xs font-bold ${
                                previewCf !== '—' && previewCf !== 'L' && Number(previewCf) > 0
                                  ? 'text-[#C81E1E]'
                                  : 'text-slate-700'
                              }`}
                            >
                              {previewCf}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 bg-slate-50">
                  <button
                    type="button"
                    disabled={savingFillDate}
                    onClick={() => setFillDateKey(null)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingFillDate || fillRowsToSave.length === 0}
                    className="rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
                  >
                    {savingFillDate
                      ? 'Saving…'
                      : `Save ${fillRowsToSave.length} ${fillRowsToSave.length === 1 ? 'Entry' : 'Entries'}`}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-right floating toast (matching App.tsx) */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            key={`cf-toast-${feedback.id}`}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: EA_EASE }}
            className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-wrap items-center gap-2.5 max-w-[92vw] px-4 py-2.5 rounded-xl text-xs font-semibold ea-shadow-float border ${
              feedback.type === 'err'
                ? 'bg-[#C81E1E] text-white border-red-300/30'
                : feedback.type === 'celebrate'
                ? 'bg-[#059669] text-white border-emerald-200/40'
                : 'bg-[#0F2942] text-white border-white/10'
            }`}
          >
            <Check
              className={`w-3.5 h-3.5 shrink-0 ${
                feedback.type === 'err'
                  ? 'hidden'
                  : feedback.type === 'celebrate'
                  ? 'text-white'
                  : 'text-emerald-400'
              }`}
            />
            <span>{feedback.text}</span>
            {feedback.copyWaDateKey && (
              <button
                type="button"
                onClick={() => void handleCopyWhatsAppForDate(feedback.copyWaDateKey!)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/20 hover:bg-white/30 px-2 py-1 text-[11px] font-bold text-white transition-colors"
              >
                <Copy className="w-3 h-3" />
                Copy WhatsApp
              </button>
            )}
            {feedback.undoAction && undoStack.length > 0 && (
              <button
                type="button"
                disabled={undoBusy}
                onClick={() => void handleUndo()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50 transition-colors"
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-white/75 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
