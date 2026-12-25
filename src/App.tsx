import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  FolderPlus,
  KeyRound,
  LogIn,
  Menu,
  Plus,
  SlidersHorizontal,
  Table2,
  Trophy,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginModal } from './components/LoginModal';
import { AccountModal } from './components/AccountModal';
import { hasQuickScoreDraft, QuickScoreStrip } from './components/QuickScoreStrip';
import { LeaderboardView } from './components/LeaderboardView';
import { BadgesShowcaseView } from './components/BadgesShowcaseView';
import { HowToUseView } from './components/HowToUseView';
import { AdminInsightsView } from './components/AdminInsightsView';
import { ScoreLoggerPanel } from './components/ScoreLoggerPanel';
import { ActivityFeed } from './components/ActivityFeed';
import { ScoreRulesView } from './components/ScoreRulesView';
import { TeamMembersView } from './components/TeamMembersView';
import { CarryForwardView } from './components/CarryForwardView';
import { LeaveCheckInModal } from './components/LeaveCheckInModal';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import {
  addBoardMember,
  addBoardMetric,
  addCarryForwardColumn,
  applyRecruitmentStagePresets,
  approvePasswordResetRequest,
  authenticateOrCreateAccount,
  changeAccountPassword,
  clearCarryForwardCell,
  cleanupOrphanedCarryForwardColumns,
  createNewBoard,
  deleteAccountAndAllData,
  deleteBoard,
  deleteBoardMember,
  deleteBoardMetric,
  deleteCarryForwardColumn,
  deleteCarryForwardHoliday,
  deleteScoreEntry,
  dismissPasswordResetRequest,
  ensureBoardInitialized,
  loadStoredSession,
  LoginAuthMode,
  logScoreBatch,
  logScoreEntry,
  markAllCarryForwardAlertsRead,
  markCarryForwardAlertRead,
  migrateLegacyCarryForwardSettings,
  removeWorkspaceAccount,
  sanitizeId,
  saveCarryForwardDateBatch,
  saveStoredSession,
  seedDecember2026CarryForwardSheet,
  setAccountPassword,
  setCarryForwardLeaveCheckInEnabled,
  setMemberAdminStatus,
  setWorkspaceProfileAdminStatus,
  submitLeaveCheckInBatch,
  subscribeToBoard,
  subscribeToCarryForwardAlerts,
  subscribeToCarryForwardEntries,
  subscribeToCarryForwardHolidays,
  subscribeToCarryForwardMembers,
  subscribeToCarryForwardSettings,
  subscribeToEntries,
  subscribeToMembers,
  subscribeToMetrics,
  subscribeToPasswordResetRequests,
  subscribeToSharedBoards,
  subscribeToWorkspaceProfiles,
  syncCarryForwardAccountLinks,
  syncMissingTeamColumnsToCarryForward,
  updateAccountProfile,
  updateBoardDetails,
  updateBoardMetric,
  updateCarryForwardColumn,
  updateCarryForwardSettings,
  updateScoreEntry,
  upsertCarryForwardCell,
  upsertCarryForwardHoliday,
  verifySessionExists,
} from './services/boardService';
import {
  AccountSession,
  ActiveTab,
  ADMIN_ACCOUNT_ID,
  BoardMember,
  BoardMetric,
  CarryForwardAlert,
  CarryForwardEntry,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardSettings,
  DEFAULT_BOARD_ID,
  isPrimaryAdmin,
  isScoreAdmin,
  PasswordResetRequest,
  ScoreBoard,
  ScoreEntry,
  VALIDATION_LIMITS,
  WorkspaceProfile,
} from './types';
import {
  detectMissedWorkingDays,
  findMatchingAccountIdForColumn,
  findMissingTeamMembersForCarryForward,
  findOrphanedCarryForwardColumns,
  getBoardMemberAccountId,
  resolveConfig,
} from './utils/carryForward';
import { getCurrentMonthKey, toMonthKey } from './utils/dateUtils';
import {
  buildScoreReplayPayload,
  CelebrationEvent,
  ScoreReplayPayload,
} from './utils/engagement';
import {
  loadSoundEnabled,
  playScoreFeedback,
  saveSoundEnabled,
} from './utils/feedback';

function readBoardIdFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('board');
  return raw ? sanitizeId(raw) : DEFAULT_BOARD_ID;
}

type ManageSection = 'rules' | 'team';

function MainApp() {
  const [session, setSession] = useState<AccountSession | null>(() => loadStoredSession());

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState<string | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountFocusSection, setAccountFocusSection] = useState<'profile' | 'password'>('profile');
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>([]);

  const [boardId, setBoardId] = useState<string>(() => readBoardIdFromUrl());
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [boardInitializing, setBoardInitializing] = useState(true);
  const [board, setBoard] = useState<ScoreBoard | null>(null);
  const [sharedBoards, setSharedBoards] = useState<ScoreBoard[]>([]);
  const [metrics, setMetrics] = useState<BoardMetric[]>([]);
  const [members, setMembers] = useState<BoardMember[]>([]);
  const [workspaceProfiles, setWorkspaceProfiles] = useState<WorkspaceProfile[]>([]);
  const [entries, setEntries] = useState<ScoreEntry[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const [cfSettings, setCfSettings] = useState<CarryForwardSettings | null>(null);
  const [cfMembers, setCfMembers] = useState<CarryForwardMember[]>([]);
  const [cfEntries, setCfEntries] = useState<CarryForwardEntry[]>([]);
  const [cfAlerts, setCfAlerts] = useState<CarryForwardAlert[]>([]);
  const [cfHolidays, setCfHolidays] = useState<CarryForwardHoliday[]>([]);
  const [cfSettingsLoaded, setCfSettingsLoaded] = useState(false);
  const [cfMembersLoaded, setCfMembersLoaded] = useState(false);
  const [cfEntriesLoaded, setCfEntriesLoaded] = useState(false);
  const [cfSeeding, setCfSeeding] = useState(false);
  const [cfSeedError, setCfSeedError] = useState<string | null>(null);
  const [checkInSnoozeTick, setCheckInSnoozeTick] = useState(0);
  const cfSeedTriggeredRef = useRef<Set<string>>(new Set());
  const cfLinkAttemptedRef = useRef<Set<string>>(new Set());
  const cfMissingSyncAttemptedRef = useRef<Set<string>>(new Set());
  const cfOrphanCleanupAttemptedRef = useRef<Set<string>>(new Set());
  const cfLegacyMigrationRef = useRef<Set<string>>(new Set());
  const checkInSnoozedKeysRef = useRef<Set<string>>(new Set());
  const cfLoaded = cfSettingsLoaded && cfMembersLoaded && cfEntriesLoaded;

  const isPrimary = useMemo(() => isPrimaryAdmin(session), [session]);
  const isAdmin = useMemo(
    () => isScoreAdmin(session, members, workspaceProfiles),
    [session, members, workspaceProfiles]
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('leaderboard');
  const [manageSection, setManageSection] = useState<ManageSection>('rules');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [scoreModalMemberId, setScoreModalMemberId] = useState<string | undefined>(undefined);
  const [editingEntry, setEditingEntry] = useState<ScoreEntry | null>(null);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [quickScoreExpandSeq, setQuickScoreExpandSeq] = useState(0);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [addingMemberModal, setAddingMemberModal] = useState(false);

  const [showNewBoardModal, setShowNewBoardModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);

  const [linkCopied, setLinkCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEvent | null>(null);
  const [activeReplay, setActiveReplay] = useState<ScoreReplayPayload | null>(null);
  const confettiTimerRef = useRef<number | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const navButtonRefs = useRef<Map<ActiveTab, HTMLButtonElement>>(new Map());
  const [navIndicator, setNavIndicator] = useState<{ x: number; width: number; ready: boolean }>({
    x: 0,
    width: 0,
    ready: false,
  });

  const measureNavIndicator = useCallback(() => {
    const navEl = desktopNavRef.current;
    const btnEl = navButtonRefs.current.get(activeTab);
    if (!navEl || !btnEl || navEl.offsetParent === null) return;
    const navRect = navEl.getBoundingClientRect();
    const btnRect = btnEl.getBoundingClientRect();
    const x = Math.round(btnRect.left - navRect.left);
    const width = Math.round(btnRect.width);
    setNavIndicator((prev) =>
      prev.x === x && prev.width === width && prev.ready
        ? prev
        : { x, width, ready: prev.width > 0 || prev.ready }
    );
  }, [activeTab]);

  useLayoutEffect(() => {
    measureNavIndicator();
    // Enable transitions right after first paint measurement settles
    const raf = window.requestAnimationFrame(() => {
      setNavIndicator((prev) => (prev.ready || prev.width === 0 ? prev : { ...prev, ready: true }));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [measureNavIndicator, isAdmin]);

  useEffect(() => {
    const navEl = desktopNavRef.current;
    const onResize = () => measureNavIndicator();
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (navEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(navEl);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [measureNavIndicator]);

  const handleCelebrationComplete = useCallback((id: string) => {
    setCelebrationEvent((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  useEffect(() => {
    return () => {
      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
      }
    };
  }, []);

  const triggerReplayAfterSave = useCallback(
    (payload: ScoreReplayPayload) => {
      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
        confettiTimerRef.current = null;
      }

      setActiveReplay(payload);
      setActiveTab('leaderboard');
      setSelectedMonth(payload.monthKey);

      if (payload.isDeduction || payload.deltaPoints === 0) {
        return;
      }

      const isMajor =
        payload.rankDelta > 0 ||
        payload.newlyEarnedBadges.length > 0 ||
        payload.crossedMilestone !== null ||
        payload.hasPlacement;

      playScoreFeedback({
        enabled: soundEnabled,
        kind: isMajor ? 'major' : 'tap',
      });

      if (isMajor) {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const fire = () => {
          setCelebrationEvent({
            id: `replay-confetti-${payload.id}`,
            memberName: payload.memberName,
            deltaPoints: payload.deltaPoints,
            headline: `+${payload.deltaPoints} pts`,
            sublabel: '',
            confetti: true,
            kind: 'major',
            confettiOnly: true,
          });
        };
        if (prefersReduced) {
          fire();
        } else {
          confettiTimerRef.current = window.setTimeout(() => {
            confettiTimerRef.current = null;
            fire();
          }, 1140);
        }
      }
    },
    [soundEnabled]
  );

  const handleClearReplay = useCallback(() => {
    if (confettiTimerRef.current !== null) {
      window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = null;
    }
    setActiveReplay(null);
  }, []);

  const handleNavigateTab = useCallback(
    (tab: ActiveTab) => {
      if (tab !== 'leaderboard') {
        handleClearReplay();
        setQuickScoreExpandSeq(0);
      }
      setActiveTab(tab);
    },
    [handleClearReplay]
  );

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) {
        playScoreFeedback({ enabled: true, kind: 'toggle' });
      }
      return next;
    });
  };

  useEffect(() => {
    const onPopState = () => setBoardId(readBoardIdFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    verifySessionExists(session.accountId)
      .then((record) => {
        if (!active) return;
        if (!record) {
          saveStoredSession(null);
          setSession(null);
          return;
        }
        const nextHasPassword = Boolean(
          record.hasPassword && record.passwordSalt && record.passwordHash
        );
        if (session.hasPassword !== nextHasPassword) {
          const updated: AccountSession = { ...session, hasPassword: nextHasPassword };
          saveStoredSession(updated);
          setSession(updated);
        }
      })
      .catch(() => {
        // Keep session on transient read failure
      });
    return () => {
      active = false;
    };
  }, [session?.accountId]);

  useEffect(() => {
    const unsub = subscribeToWorkspaceProfiles((list) => setWorkspaceProfiles(list));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isPrimary) {
      setPasswordResetRequests([]);
      return;
    }
    const unsub = subscribeToPasswordResetRequests(
      (list) => setPasswordResetRequests(list),
      () => {
        // Keep current list on transient error
      }
    );
    return () => unsub();
  }, [isPrimary]);

  useEffect(() => {
    let cancelled = false;
    let unsubBoard: (() => void) | undefined;
    let unsubSharedBoards: (() => void) | undefined;
    let unsubMetrics: (() => void) | undefined;
    let unsubMembers: (() => void) | undefined;
    let unsubEntries: (() => void) | undefined;

    const startSync = async () => {
      setBoardInitializing(true);
      setDataError(null);
      try {
        const activeBoardId = await ensureBoardInitialized(
          boardId,
          session?.accountId || 'system-workspace',
          session?.name || 'RK HR Management'
        );
        if (cancelled) return;

        unsubBoard = subscribeToBoard(
          activeBoardId,
          (b) => setBoard(b),
          (err) => setDataError(err.message)
        );
        unsubSharedBoards = subscribeToSharedBoards(
          (list) => setSharedBoards(list),
          (err) => setDataError(err.message)
        );
        unsubMetrics = subscribeToMetrics(
          activeBoardId,
          (list) => setMetrics(list),
          (err) => setDataError(err.message)
        );
        unsubMembers = subscribeToMembers(
          activeBoardId,
          (list) => setMembers(list),
          (err) => setDataError(err.message)
        );
        unsubEntries = subscribeToEntries(
          activeBoardId,
          (list) => setEntries(list),
          (err) => setDataError(err.message)
        );
      } catch (err) {
        if (!cancelled) {
          setDataError(err instanceof Error ? err.message : 'Unable to connect to board.');
        }
      } finally {
        if (!cancelled) setBoardInitializing(false);
      }
    };

    startSync();

    return () => {
      cancelled = true;
      unsubBoard?.();
      unsubSharedBoards?.();
      unsubMetrics?.();
      unsubMembers?.();
      unsubEntries?.();
    };
  }, [boardId, boardRefreshKey]);

  // Privacy-gated Carry Forward sync: ONLY subscribes when signed in.
  // Clears all Carry Forward data immediately when signed out.
  useEffect(() => {
    if (!session?.accountId) {
      setCfSettings(null);
      setCfMembers([]);
      setCfEntries([]);
      setCfAlerts([]);
      setCfHolidays([]);
      setCfSettingsLoaded(false);
      setCfMembersLoaded(false);
      setCfEntriesLoaded(false);
      setCfSeedError(null);
      return;
    }
    if (boardInitializing) return;

    setCfSettingsLoaded(false);
    setCfMembersLoaded(false);
    setCfEntriesLoaded(false);
    setCfSeedError(null);

    const unsubCfSettings = subscribeToCarryForwardSettings(
      boardId,
      (s) => {
        setCfSettings(s);
        setCfSettingsLoaded(true);
      },
      () => {
        setCfSettingsLoaded(true);
      }
    );
    const unsubCfMembers = subscribeToCarryForwardMembers(
      boardId,
      (list) => {
        setCfMembers(list);
        setCfMembersLoaded(true);
      },
      () => {
        setCfMembersLoaded(true);
      }
    );
    const unsubCfEntries = subscribeToCarryForwardEntries(
      boardId,
      (list) => {
        setCfEntries(list);
        setCfEntriesLoaded(true);
      },
      () => {
        setCfEntriesLoaded(true);
      }
    );
    const unsubCfAlerts = subscribeToCarryForwardAlerts(
      boardId,
      (list) => setCfAlerts(list),
      () => {
        // Non-fatal alert sync failure
      }
    );
    const unsubCfHolidays = subscribeToCarryForwardHolidays(
      boardId,
      (list) => setCfHolidays(list),
      () => {
        // Non-fatal holiday sync failure
      }
    );

    return () => {
      unsubCfSettings();
      unsubCfMembers();
      unsubCfEntries();
      unsubCfAlerts();
      unsubCfHolidays();
    };
  }, [boardId, boardRefreshKey, session?.accountId, boardInitializing]);

  const runDec2026Seed = useCallback(async () => {
    if (!isAdmin || !session || boardId !== DEFAULT_BOARD_ID) return;
    setCfSeeding(true);
    setCfSeedError(null);
    try {
      await seedDecember2026CarryForwardSheet({
        boardId,
        adminAccountId: session.accountId,
        workspaceProfiles,
        boardMembers: members,
      });
    } catch (err) {
      setCfSeedError(err instanceof Error ? err.message : 'Preload failed.');
    } finally {
      setCfSeeding(false);
    }
  }, [isAdmin, session, boardId, workspaceProfiles, members]);

  // One-time safe seeding: ONLY triggers when an admin opens Carry Forward tab.
  // Never deletes cfSeedTriggeredRef on catch to prevent retry loops.
  useEffect(() => {
    if (
      activeTab !== 'sheet' ||
      !isAdmin ||
      !session ||
      boardId !== DEFAULT_BOARD_ID ||
      boardInitializing ||
      !cfLoaded ||
      cfSettings?.seededDec2026 === true ||
      cfSeedTriggeredRef.current.has(boardId)
    ) {
      return;
    }
    cfSeedTriggeredRef.current.add(boardId);
    runDec2026Seed();
  }, [activeTab, isAdmin, session, boardId, boardInitializing, cfLoaded, cfSettings?.seededDec2026, runDec2026Seed]);

  // Signature-based auto-linking for preloaded columns when teammates sign up
  useEffect(() => {
    if (!session || !cfLoaded || cfMembers.length === 0) return;
    const unlinkedCols = cfMembers.filter((c) => !c.linkedAccountId);
    if (unlinkedCols.length === 0) return;
    const matchSignature = unlinkedCols
      .map((c) => {
        const matched = findMatchingAccountIdForColumn({
          matchKey: c.matchKey,
          displayName: c.displayName,
          workspaceProfiles: [],
          boardMembers: members,
        });
        return matched ? `${c.columnId}:${matched}` : '';
      })
      .filter(Boolean)
      .sort()
      .join('|');
    if (!matchSignature) return;
    const guardKey = `${boardId}::${session.accountId}::${matchSignature}`;
    if (cfLinkAttemptedRef.current.has(guardKey)) return;
    cfLinkAttemptedRef.current.add(guardKey);

    syncCarryForwardAccountLinks({
      boardId,
      members: cfMembers,
      workspaceProfiles,
      boardMembers: members,
      actorAccountId: session.accountId,
      isAdmin,
    }).catch(() => {
      // Non-fatal
    });
  }, [session, cfLoaded, cfMembers, workspaceProfiles, members, boardId, isAdmin]);

  // Auto-create Carry Forward columns for missing non-admin teammates (e.g. Gopal or new signups)
  useEffect(() => {
    if (
      activeTab !== 'sheet' ||
      !isAdmin ||
      !session ||
      boardInitializing ||
      !cfLoaded ||
      (boardId === DEFAULT_BOARD_ID && cfSettings?.seededDec2026 !== true)
    ) {
      return;
    }
    const missing = findMissingTeamMembersForCarryForward({
      cfMembers,
      workspaceProfiles,
      boardMembers: members,
    });
    if (missing.length === 0) return;
    const signature = missing.map((m) => m.accountId).sort().join('|');
    const guardKey = `${boardId}::${signature}`;
    if (cfMissingSyncAttemptedRef.current.has(guardKey)) return;
    cfMissingSyncAttemptedRef.current.add(guardKey);

    syncMissingTeamColumnsToCarryForward({
      boardId,
      adminAccountId: session.accountId,
      cfMembers,
      workspaceProfiles,
      boardMembers: members,
    }).catch(() => {
      // Non-fatal — admin can also click Sync Team Members manually
    });
  }, [activeTab, isAdmin, session, boardId, boardInitializing, cfLoaded, cfSettings?.seededDec2026, cfMembers, workspaceProfiles, members]);

  // Remove orphaned Carry Forward columns for deleted accounts or users no longer on the leaderboard.
  // Preserves unjoined preloaded teammates (linkedAccountId === '').
  useEffect(() => {
    if (
      activeTab !== 'sheet' ||
      !isAdmin ||
      !session ||
      boardInitializing ||
      members.length === 0 ||
      !cfLoaded ||
      (boardId === DEFAULT_BOARD_ID && cfSettings?.seededDec2026 !== true)
    ) {
      return;
    }
    const orphaned = findOrphanedCarryForwardColumns({
      cfMembers,
      boardMembers: members,
    });
    if (orphaned.length === 0) return;
    const signature = orphaned.map((c) => c.columnId).sort().join('|');
    const guardKey = `${boardId}::${signature}`;
    if (cfOrphanCleanupAttemptedRef.current.has(guardKey)) return;
    cfOrphanCleanupAttemptedRef.current.add(guardKey);

    cleanupOrphanedCarryForwardColumns({
      boardId,
      cfMembers,
      boardMembers: members,
    }).catch(() => {
      // Non-fatal; never retry-loop
    });
  }, [activeTab, isAdmin, session, boardId, boardInitializing, cfLoaded, cfSettings?.seededDec2026, cfMembers, members]);

  // One-time cleanup for legacy carryOverYearEnd settings doc (resets old leaveTarget: 6 to 0).
  useEffect(() => {
    if (
      !isAdmin ||
      !session ||
      boardInitializing ||
      !cfSettingsLoaded ||
      !cfSettings ||
      cfSettings.carryOverYearEnd === undefined
    ) {
      return;
    }
    if (cfLegacyMigrationRef.current.has(boardId)) return;
    cfLegacyMigrationRef.current.add(boardId);

    migrateLegacyCarryForwardSettings({
      boardId,
      adminAccountId: session.accountId,
    }).catch(() => {
      // Non-fatal; never retry-loop
    });
  }, [isAdmin, session, boardId, boardInitializing, cfSettingsLoaded, cfSettings]);

  const requireLogin = (reason: string, afterLogin?: () => void) => {
    setLoginPromptReason(reason);
    setPendingAction(() => afterLogin || null);
    setShowLoginModal(true);
  };

  const handleLogin = async (data: {
    name: string;
    email: string;
    department: string;
    password: string;
    mode: LoginAuthMode;
  }) => {
    const loggedIn = await authenticateOrCreateAccount({
      ...data,
      currentBoardId: boardId,
    });
    setSession(loggedIn);
    setShowLoginModal(false);
    setLoginPromptReason(undefined);
    if (pendingAction) {
      const action = pendingAction;
      setPendingAction(null);
      action();
    }
  };

  const handleSignOut = () => {
    saveStoredSession(null);
    setSession(null);
  };

  const handleDeleteAccount = async () => {
    if (!session) return;
    await deleteAccountAndAllData({
      accountId: session.accountId,
      currentBoardId: boardId,
    });
    setSession(null);
  };

  const switchBoard = (nextId: string) => {
    if (nextId === '__new__') {
      openNewBoardFlow();
      return;
    }
    const clean = sanitizeId(nextId);
    const url = new URL(window.location.href);
    url.searchParams.set('board', clean);
    window.history.pushState({}, '', url.toString());
    handleClearReplay();
    setBoardId(clean);
    setActiveTab('leaderboard');
    setMobileMenuOpen(false);
  };

  const shareUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('board', boardId);
    return url.toString();
  }, [boardId]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const isCurrentUserOnBoard = useMemo(() => {
    if (!session) return false;
    return members.some(
      (m) => m.linkedAccountId === session.accountId || m.id === `member-${session.accountId}`
    );
  }, [members, session]);

  const handleJoinBoard = async () => {
    if (!session) {
      requireLogin('Sign in with your name and email to join this leaderboard.');
      return;
    }
    if (isCurrentUserOnBoard) return;
    await addBoardMember({
      boardId,
      name: session.name,
      role: session.department || 'Consultant',
      addedByAccountId: session.accountId,
      linkedAccountId: session.accountId,
    });
  };

  const openLogScoreFlow = (memberId?: string) => {
    if (!session) {
      requireLogin('Enter your name and email to add a score.', () => {
        setEditingEntry(null);
        setScoreModalMemberId(memberId);
        setShowScoreModal(true);
      });
      return;
    }
    setEditingEntry(null);
    setScoreModalMemberId(isAdmin ? memberId : `member-${session.accountId}`);
    setShowScoreModal(true);
  };

  const openEditEntryFlow = (entry: ScoreEntry) => {
    if (!session) {
      requireLogin('Sign in with your name and email to edit scores.');
      return;
    }
    const isOwn =
      entry.memberId === `member-${session.accountId}` &&
      entry.submittedByAccountId === session.accountId;
    if (!isAdmin && !isOwn) {
      return;
    }
    setEditingEntry(entry);
    setScoreModalMemberId(entry.memberId);
    setShowScoreModal(true);
  };

  const openAddMemberFlow = () => {
    if (!session) {
      requireLogin('Enter your name and email to continue.');
      return;
    }
    if (!isAdmin) return;
    setShowAddMemberModal(true);
  };

  const openNewBoardFlow = () => {
    if (!session) {
      requireLogin('Enter your name and email to create a new board.', () => {
        setShowNewBoardModal(true);
      });
      return;
    }
    setShowNewBoardModal(true);
  };

  const handleAddMemberModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !isAdmin || !newMemberName.trim()) return;
    setAddingMemberModal(true);
    try {
      await addBoardMember({
        boardId,
        name: newMemberName.trim(),
        role: newMemberRole.trim(),
        addedByAccountId: session.accountId,
      });
      setNewMemberName('');
      setNewMemberRole('');
      setShowAddMemberModal(false);
    } finally {
      setAddingMemberModal(false);
    }
  };

  const handleCreateNewBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !newBoardName.trim()) return;
    setCreatingBoard(true);
    try {
      const createdId = await createNewBoard({
        name: newBoardName.trim(),
        description: newBoardDesc.trim(),
        accountId: session.accountId,
        userName: session.name,
        userDepartment: session.department,
      });
      setNewBoardName('');
      setNewBoardDesc('');
      setShowNewBoardModal(false);
      switchBoard(createdId);
    } finally {
      setCreatingBoard(false);
    }
  };

  const handleDeleteBoard = async (targetBoardId: string) => {
    if (!isPrimary) return;
    await deleteBoard(targetBoardId);
    if (targetBoardId === boardId) {
      const nextBoard = sharedBoards.find((b) => b.id !== targetBoardId);
      if (nextBoard) {
        switchBoard(nextBoard.id);
      } else if (targetBoardId !== DEFAULT_BOARD_ID) {
        switchBoard(DEFAULT_BOARD_ID);
      } else {
        setBoardRefreshKey((k) => k + 1);
      }
    }
  };

  const handleToggleMemberAdmin = async (memberId: string, nextIsAdmin: boolean) => {
    if (!isPrimary) return;
    const target = members.find((m) => m.id === memberId);
    await setMemberAdminStatus({
      boardId,
      memberId,
      isAdmin: nextIsAdmin,
      linkedAccountId: target?.linkedAccountId,
    });
  };

  const handleDeleteMemberSafe = async (memberId: string) => {
    if (!isAdmin) return;
    const target = members.find((m) => m.id === memberId);
    const isTargetPrimary =
      memberId === `member-${ADMIN_ACCOUNT_ID}` ||
      target?.linkedAccountId === ADMIN_ACCOUNT_ID;
    if (isTargetPrimary && !isPrimary) return;
    await deleteBoardMember(boardId, memberId);
  };

  const handleQuickLogBatch = async (payload: {
    memberId: string;
    memberName: string;
    items: Array<{
      metricId: string;
      metricName: string;
      basePoints: number;
      multiplier: number;
      note: string;
    }>;
  }) => {
    if (!session) return;
    const replayMonthKey = getCurrentMonthKey();
    const pendingReplay = buildScoreReplayPayload({
      members,
      entries,
      monthKey: replayMonthKey,
      memberId: payload.memberId,
      memberName: payload.memberName,
      items: payload.items,
    });
    await logScoreBatch({
      boardId,
      ...payload,
      submittedByAccountId: session.accountId,
      submittedByName: session.name,
    });
    triggerReplayAfterSave(pendingReplay);
  };

  useEffect(() => {
    if (activeTab === 'insights' && !isAdmin) {
      setActiveTab('leaderboard');
    }
  }, [activeTab, isAdmin]);

  const pendingResetCount = useMemo(
    () => (isPrimary ? passwordResetRequests.filter((r) => r.status === 'pending').length : 0),
    [isPrimary, passwordResetRequests]
  );

  const unreadCfAlertsCount = useMemo(
    () => (isAdmin ? cfAlerts.filter((a) => a.status === 'unread').length : 0),
    [isAdmin, cfAlerts]
  );

  const ownCfColumn = useMemo(() => {
    if (!session || cfMembers.length === 0 || members.length === 0) return null;
    const isOnBoard = members.some(
      (m) => getBoardMemberAccountId(m) === session.accountId
    );
    if (!isOnBoard) return null;
    return (
      cfMembers.find((col) => {
        if (col.linkedAccountId === session.accountId) return true;
        if (!col.linkedAccountId) {
          const matched = findMatchingAccountIdForColumn({
            matchKey: col.matchKey,
            displayName: col.displayName,
            workspaceProfiles: [],
            boardMembers: members,
          });
          return matched === session.accountId;
        }
        return false;
      }) || null
    );
  }, [session, cfMembers, members]);

  const cfConfig = useMemo(() => resolveConfig(cfSettings), [cfSettings]);

  const missedCheckInDays = useMemo(() => {
    if (!session || !cfLoaded || !ownCfColumn || !cfConfig.leaveCheckInEnabled) return [];
    const snoozeKey = `${boardId}:${session.accountId}`;
    if (checkInSnoozedKeysRef.current.has(snoozeKey)) return [];
    return detectMissedWorkingDays({
      member: ownCfColumn,
      entries: cfEntries,
      settings: cfSettings,
      customHolidays: cfHolidays,
    });
  }, [
    session,
    cfLoaded,
    ownCfColumn,
    cfConfig.leaveCheckInEnabled,
    boardId,
    cfEntries,
    cfSettings,
    cfHolidays,
    checkInSnoozeTick,
  ]);

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'sheet', label: 'Carry Forward', icon: Table2, badge: unreadCfAlertsCount },
    { id: 'badges', label: 'Badges', icon: Award },
    ...(isAdmin ? [{ id: 'insights' as ActiveTab, label: 'Insights', icon: BarChart3 }] : []),
    { id: 'activity', label: 'Activity', icon: Activity },
    { id: 'guide', label: 'How to Use', icon: BookOpen },
    { id: 'manage', label: 'Rules & Team', icon: SlidersHorizontal, badge: pendingResetCount },
  ];

  const availableBoards = useMemo(() => {
    const mapped = sharedBoards.map((b) => ({ id: b.id, label: b.name }));
    if (!mapped.some((b) => b.id === boardId)) {
      return [
        {
          id: boardId,
          label:
            board?.name ||
            (boardId === DEFAULT_BOARD_ID ? 'RK HR Team Scoreboard' : boardId),
        },
        ...mapped,
      ];
    }
    return mapped;
  }, [board?.name, boardId, sharedBoards]);

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex flex-col">
      {/* RK HR Management Executive Top Bar */}
      <header className="md:sticky md:top-0 z-30 h-14 sm:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: RK HR Management Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-lg shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left"
            >
              <span className="w-7 h-7 rounded-md bg-[#0F2942] text-white font-display text-xs font-bold flex items-center justify-center border-b-2 border-[#C81E1E] shrink-0">
                RK
              </span>
              <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-[#0F2942] truncate">
                RK HR Management
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Navigation */}
          <nav
            ref={desktopNavRef}
            aria-label="Main navigation"
            className="hidden md:flex relative items-center gap-3 lg:gap-4 shrink-0 h-full"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    if (el) navButtonRefs.current.set(item.id, el);
                    else navButtonRefs.current.delete(item.id);
                  }}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`inline-flex items-center gap-1.5 h-full text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#0F2942]' : 'text-slate-500 hover:text-[#0F2942]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-bold text-white bg-[#C81E1E] rounded-full tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-px bg-[#C81E1E] rk-nav-indicator"
              style={{
                opacity: navIndicator.width > 0 ? 1 : 0,
                transform: `translate3d(${navIndicator.x}px, 0, 0) scaleX(${navIndicator.width})`,
                transition: navIndicator.ready
                  ? 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease-out'
                  : 'none',
              }}
            />
          </nav>

          {/* Zone 3: Share, Account, and Score CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="Copy share link"
              onClick={handleCopyShareLink}
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 rk-press whitespace-nowrap shrink-0"
            >
              {linkCopied ? (
                <Check key="share-ok" className="w-3.5 h-3.5 text-emerald-700 rk-pop-tick" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{linkCopied ? 'Copied' : 'Share'}</span>
            </button>

            {session ? (
              <button
                type="button"
                aria-label="Account settings"
                onClick={() => {
                  setAccountFocusSection(session.hasPassword === false ? 'password' : 'profile');
                  setShowAccountModal(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 rk-press whitespace-nowrap shrink-0 max-w-44 truncate"
              >
                <UserCog className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">
                  {session.name}
                  {isAdmin ? ' (Admin)' : ''}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => requireLogin('Enter your name and email to sign in.')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-[#0F2942] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 rk-press whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 rk-backdrop-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-full bg-white h-full flex flex-col border-r border-slate-200 rk-drawer-left-in">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-base font-bold text-[#0F2942]">
                RK HR Management
              </span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-4 space-y-5 overflow-y-auto">
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleNavigateTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-semibold rounded-lg ${
                        active ? 'bg-[#0F2942] text-white' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1 text-left">{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[11px] font-bold text-white bg-[#C81E1E] rounded-full tabular-nums">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between px-2">
                  <span className="text-xs font-semibold text-slate-500">Boards</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openNewBoardFlow();
                    }}
                    className="text-xs font-semibold text-[#C81E1E]"
                  >
                    + New
                  </button>
                </div>
                {availableBoards.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => switchBoard(b.id)}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium rounded truncate ${
                      boardId === b.id
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 space-y-2">
              {session ? (
                <>
                  <p className="text-sm font-semibold text-slate-900 truncate">{session.name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {session.email}
                    {isAdmin ? ' · Score Admin' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAccountFocusSection(session.hasPassword === false ? 'password' : 'profile');
                      setShowAccountModal(true);
                    }}
                    className="w-full mt-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    Account &amp; Delete
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    requireLogin('Sign in with your name and email to add scores.');
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-lg"
                >
                  Sign In (Email &amp; Name)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-5 sm:space-y-6">
        {session && !isPrimary && session.hasPassword === false && (
          <div
            role="region"
            aria-label="Account security reminder"
            className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0 text-xs text-amber-950">
              <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Protect your account</strong> — set a password so only you can sign in with{' '}
                <span className="font-mono">{session.email}</span>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAccountFocusSection('password');
                setShowAccountModal(true);
              }}
              className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] whitespace-nowrap shrink-0"
            >
              Set Password
            </button>
          </div>
        )}

        {dataError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {dataError}
          </div>
        )}

        {activeTab === 'leaderboard' && (
          <div key="tab-leaderboard" className="rk-view-enter">
            <LeaderboardView
              boardName={board?.name || (boardInitializing ? 'Loading board...' : boardId)}
              boardDescription={board?.description}
              boardLoading={boardInitializing}
              boardSwitcherSlot={
                <select
                  aria-label="Switch scoreboard"
                  value={boardId}
                  onChange={(e) => switchBoard(e.target.value)}
                  className="w-full sm:w-auto sm:max-w-48 text-xs font-semibold text-white bg-[#163A5F] border border-white/15 rounded-lg px-2.5 py-2 sm:py-1.5 truncate focus:outline-none focus:ring-2 focus:ring-white/40"
                >
                  {availableBoards.map((b) => (
                    <option key={b.id} value={b.id} className="text-slate-900 bg-white">
                      {b.label}
                    </option>
                  ))}
                  {!availableBoards.some((b) => b.id === boardId) && (
                    <option value={boardId} className="text-slate-900 bg-white">
                      {board?.name || (boardInitializing ? 'Loading...' : boardId)}
                    </option>
                  )}
                  <option value="__new__" className="text-slate-900 bg-white">
                    + New Board...
                  </option>
                </select>
              }
              shareUrl={shareUrl}
              members={members}
              entries={entries}
              loading={boardInitializing}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              currentAccountId={session?.accountId || null}
              isAdmin={isAdmin}
              isCurrentUserOnBoard={isCurrentUserOnBoard}
              onJoinBoard={handleJoinBoard}
              onQuickAddScore={(memberId) => openLogScoreFlow(memberId)}
              onEditEntry={openEditEntryFlow}
              onDeleteEntry={(entryId) => deleteScoreEntry(boardId, entryId)}
              onDeleteMember={handleDeleteMemberSafe}
              onOpenAddMember={openAddMemberFlow}
              onRequireLogin={(reason) => requireLogin(reason)}
              activeReplay={activeReplay}
              onClearReplay={handleClearReplay}
              onNavigateToBadges={() => handleNavigateTab('badges')}
              quickScoreSlot={
                <QuickScoreStrip
                  boardId={boardId}
                  metrics={metrics}
                  members={members}
                  entries={entries}
                  selectedMonth={selectedMonth}
                  dailyTarget={board?.dailyTarget ?? VALIDATION_LIMITS.DEFAULT_DAILY_TARGET}
                  scoringPolicy={board?.scoringPolicy || 'cumulative'}
                  currentAccountId={session?.accountId || null}
                  currentUserName={session?.name || null}
                  isAdmin={isAdmin}
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  onRequireLogin={(reason) => requireLogin(reason)}
                  onQuickLogBatch={handleQuickLogBatch}
                  onOpenCustomScore={(memberId) => openLogScoreFlow(memberId)}
                  expandRequestSeq={quickScoreExpandSeq}
                />
              }
            />
          </div>
        )}

        {activeTab === 'sheet' && (
          <div key="tab-sheet" className="rk-view-enter">
            <CarryForwardView
              boardId={boardId}
              session={session}
              isAdmin={isAdmin}
              workspaceProfiles={workspaceProfiles}
              boardMembers={members}
              settings={cfSettings}
              members={cfMembers}
              entries={cfEntries}
              alerts={cfAlerts}
              holidays={cfHolidays}
              loaded={cfLoaded}
              seeding={cfSeeding}
              seedError={cfSeedError}
              onRetrySeed={() => {
                cfSeedTriggeredRef.current.add(boardId);
                runDec2026Seed();
              }}
              onRequestSignIn={() =>
                requireLogin('Sign in to enter your daily CVs and leave status.')
              }
              onSaveSettings={async (params) => {
                if (!session) return;
                await updateCarryForwardSettings({
                  boardId,
                  adminAccountId: session.accountId,
                  ...params,
                });
              }}
              onToggleLeaveCheckIn={async (enabled) => {
                if (!session) return;
                await setCarryForwardLeaveCheckInEnabled({
                  boardId,
                  adminAccountId: session.accountId,
                  enabled,
                });
              }}
              onAddColumn={async (params) => {
                if (!session) return;
                await addCarryForwardColumn({
                  boardId,
                  adminAccountId: session.accountId,
                  ...params,
                });
              }}
              onUpdateColumn={async (params) => {
                if (!session) return;
                await updateCarryForwardColumn({
                  boardId,
                  adminAccountId: session.accountId,
                  ...params,
                });
              }}
              onDeleteColumn={async (columnId) => {
                await deleteCarryForwardColumn({ boardId, columnId });
              }}
              onSaveCell={async (params) => {
                if (!session) return;
                await upsertCarryForwardCell({
                  boardId,
                  actorAccountId: session.accountId,
                  isAdmin,
                  ...params,
                });
              }}
              onSaveDateBatch={async (params) => {
                if (!session) return 0;
                return saveCarryForwardDateBatch({
                  boardId,
                  adminAccountId: session.accountId,
                  ...params,
                });
              }}
              onClearCell={async (params) => {
                await clearCarryForwardCell({ boardId, ...params });
              }}
              onMarkAlertRead={async (alertId) => {
                await markCarryForwardAlertRead({ boardId, alertId });
              }}
              onMarkAllAlertsRead={async (alertIds) => {
                await markAllCarryForwardAlertsRead({ boardId, alertIds });
              }}
              onSaveHoliday={async ({ dateKey, label }) => {
                if (!session) return;
                await upsertCarryForwardHoliday({
                  boardId,
                  dateKey,
                  label,
                  adminAccountId: session.accountId,
                });
              }}
              onDeleteHoliday={async (dateKey) => {
                await deleteCarryForwardHoliday({ boardId, dateKey });
              }}
              onSyncTeamMembers={async () => {
                if (!session) return 0;
                return syncMissingTeamColumnsToCarryForward({
                  boardId,
                  adminAccountId: session.accountId,
                  cfMembers,
                  workspaceProfiles,
                  boardMembers: members,
                });
              }}
            />
          </div>
        )}

        {activeTab === 'badges' && (
          <div key="tab-badges" className="rk-view-enter">
            <BadgesShowcaseView
              members={members}
              entries={entries}
              loading={boardInitializing}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              currentAccountId={session?.accountId || null}
              onRequireLogin={(reason) => requireLogin(reason)}
            />
          </div>
        )}

        {activeTab === 'guide' && (
          <div key="tab-guide" className="rk-view-enter">
            <HowToUseView
              metrics={metrics}
              members={members}
              entries={entries}
              selectedMonth={selectedMonth}
              dailyTarget={board?.dailyTarget ?? VALIDATION_LIMITS.DEFAULT_DAILY_TARGET}
              cfSettings={cfSettings}
              currentAccountId={session?.accountId || null}
              isAdmin={isAdmin}
              onNavigate={(tab) => setActiveTab(tab)}
              onRequireLogin={(reason) => requireLogin(reason)}
            />
          </div>
        )}

        {activeTab === 'insights' && isAdmin && (
          <div key="tab-insights" className="rk-view-enter">
            <AdminInsightsView
              members={members}
              metrics={metrics}
              entries={entries}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              loading={boardInitializing}
              cfSettings={cfSettings}
              cfMembers={cfMembers}
              cfEntries={cfEntries}
              cfAlerts={cfAlerts}
              cfHolidays={cfHolidays}
              cfLoaded={cfLoaded}
              workspaceProfiles={workspaceProfiles}
              currentAccountId={session?.accountId || null}
              onOpenSheet={() => setActiveTab('sheet')}
            />
          </div>
        )}

        {activeTab === 'activity' && (
          <div key="tab-activity" className="rk-view-enter">
            <ActivityFeed
              entries={entries}
              members={members}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              currentAccountId={session?.accountId || null}
              isAdmin={isAdmin}
              onEditEntry={openEditEntryFlow}
              onDeleteEntry={(entryId) => deleteScoreEntry(boardId, entryId)}
              onRequireLogin={(reason) => requireLogin(reason)}
            />
          </div>
        )}

        {activeTab === 'manage' && (
          <div key="tab-manage" className="space-y-5 sm:space-y-6 rk-view-enter">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Management section"
                className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setManageSection('rules')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    manageSection === 'rules'
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Score Rules</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManageSection('team')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    manageSection === 'team'
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Teammates &amp; Boards</span>
                  {pendingResetCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-bold text-white bg-[#C81E1E] rounded-full tabular-nums shrink-0">
                      {pendingResetCount}
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={openNewBoardFlow}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-[#0F2942] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Create New Board</span>
              </button>
            </div>

            {manageSection === 'rules' ? (
              <ScoreRulesView
                board={board}
                metrics={metrics}
                currentAccountId={session?.accountId || null}
                isAdmin={isAdmin}
                onRequireLogin={(reason) => requireLogin(reason)}
                onAddMetric={async (payload) => {
                  await addBoardMetric({
                    boardId,
                    ...payload,
                    createdByAccountId: session?.accountId || 'system',
                  });
                }}
                onUpdateMetric={(payload) =>
                  updateBoardMetric({
                    boardId,
                    ...payload,
                  })
                }
                onDeleteMetric={(metricId) => deleteBoardMetric(boardId, metricId)}
                onApplyRecruitmentPresets={() =>
                  applyRecruitmentStagePresets({
                    boardId,
                    existingMetrics: metrics,
                    actorAccountId: session?.accountId || 'system',
                  })
                }
                onUpdateBoardDetails={(payload) =>
                  updateBoardDetails({
                    boardId,
                    ...payload,
                  })
                }
              />
            ) : (
              <TeamMembersView
                members={members}
                workspaceProfiles={workspaceProfiles}
                boards={sharedBoards}
                currentBoardId={boardId}
                currentAccountId={session?.accountId || null}
                currentUserName={session?.name || null}
                isCurrentUserOnBoard={isCurrentUserOnBoard}
                isAdmin={isAdmin}
                isPrimaryAdmin={isPrimary}
                shareUrl={shareUrl}
                passwordResetRequests={passwordResetRequests}
                onApproveResetRequest={async (req) => {
                  if (!session || !isPrimary) return;
                  await approvePasswordResetRequest({
                    requestId: req.requestId,
                    accountId: req.accountId,
                    adminAccountId: session.accountId,
                  });
                }}
                onDismissResetRequest={async (req) => {
                  if (!session || !isPrimary) return;
                  await dismissPasswordResetRequest({
                    requestId: req.requestId,
                    adminAccountId: session.accountId,
                  });
                }}
                onJoinBoard={handleJoinBoard}
                onRestoreProfile={async (profile) => {
                  if (!session || !isAdmin) return;
                  await addBoardMember({
                    boardId,
                    name: profile.name,
                    role: profile.department || 'Teammate',
                    linkedAccountId: profile.accountId,
                    addedByAccountId: session.accountId,
                  });
                }}
                onToggleProfileAdmin={async (profile, nextIsAdmin) => {
                  if (!isPrimary) return;
                  await setWorkspaceProfileAdminStatus({
                    boardId,
                    accountId: profile.accountId,
                    isAdmin: nextIsAdmin,
                  });
                }}
                onRemoveProfile={async (profile) => {
                  if (!isAdmin || profile.accountId === ADMIN_ACCOUNT_ID) return;
                  await removeWorkspaceAccount({
                    accountId: profile.accountId,
                    currentBoardId: boardId,
                  });
                }}
                onAddMember={(name, role, email) =>
                  addBoardMember({
                    boardId,
                    name,
                    role,
                    email,
                    addedByAccountId: session?.accountId || 'system',
                  })
                }
                onDeleteMember={handleDeleteMemberSafe}
                onToggleMemberAdmin={handleToggleMemberAdmin}
                onSwitchBoard={switchBoard}
                onDeleteBoard={handleDeleteBoard}
              />
            )}
          </div>
        )}
      </main>

      {/* Quiet RK HR Management Footer */}
      <footer className="border-t border-slate-200 bg-white mt-6 sm:mt-8 pb-16 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#0F2942]">RK HR Management</span>
            <span aria-hidden="true">·</span>
            <span>Clients &amp; candidates happiness is our prime motto.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span>Integrity · Customer Focus · Ownership · Collaboration</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://rkhrm.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0F2942] hover:text-[#C81E1E] transition-colors"
            >
              rkhrm.com
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {navItems
            .filter((item) => {
              if (item.id === 'guide') return false;
              if (isAdmin && item.id === 'badges') return false;
              if (!isAdmin && item.id === 'activity') return false;
              return true;
            })
            .map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const shortLabel =
                item.id === 'manage'
                  ? 'Rules'
                  : item.id === 'sheet'
                  ? 'Carry Fwd'
                  : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                    active ? 'text-[#0F2942]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'text-[#C81E1E]' : ''}`} />
                  <span className="truncate max-w-full px-1">{shortLabel}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute top-1 right-2 inline-flex items-center justify-center min-w-3.5 h-3.5 px-1 text-[9px] font-bold text-white bg-[#C81E1E] rounded-full tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          {!isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (!session) {
                  requireLogin('Enter your name and email to add your points.');
                  return;
                }
                handleNavigateTab('leaderboard');
                setQuickScoreExpandSeq((n) => n + 1);
              }}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#C81E1E]"
            >
              <Plus className="w-5 h-5" />
              <span>Add Score</span>
            </button>
          )}
        </div>
      </nav>

      {/* Log / Edit Score Modal */}
      {showScoreModal && session && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 rk-backdrop-in"
        >
          <div className="w-full max-w-2xl mx-auto max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl rk-modal-in">
            <ScoreLoggerPanel
              boardId={boardId}
              members={members}
              metrics={metrics}
              scoringPolicy={board?.scoringPolicy || 'cumulative'}
              currentAccountId={session.accountId}
              currentUserEmail={session.email}
              isAdmin={isAdmin}
              initialMemberId={scoreModalMemberId}
              editingEntry={editingEntry}
              isModal
              onClose={() => {
                setShowScoreModal(false);
                setEditingEntry(null);
              }}
              onSwitchAccount={() => {
                setShowScoreModal(false);
                setEditingEntry(null);
                setShowAccountModal(true);
              }}
              onAddMember={(name, role) =>
                addBoardMember({
                  boardId,
                  name,
                  role,
                  addedByAccountId: session.accountId,
                })
              }
              onAddMetric={(payload) =>
                addBoardMetric({
                  boardId,
                  ...payload,
                  createdByAccountId: session.accountId,
                })
              }
              onUpdateMetric={(payload) =>
                updateBoardMetric({
                  boardId,
                  ...payload,
                })
              }
              onDeleteMetric={(metricId) => deleteBoardMetric(boardId, metricId)}
              onSubmitScore={async (payload) => {
                const replayMonthKey = getCurrentMonthKey();
                const pendingReplay = buildScoreReplayPayload({
                  members,
                  entries,
                  monthKey: replayMonthKey,
                  memberId: payload.memberId,
                  memberName: payload.memberName,
                  items: [
                    {
                      metricId: payload.metricId,
                      metricName: payload.metricName,
                      basePoints: payload.basePoints,
                      multiplier: payload.multiplier,
                    },
                  ],
                });
                await logScoreEntry({
                  boardId,
                  ...payload,
                  submittedByAccountId: session.accountId,
                  submittedByName: session.name,
                });
                triggerReplayAfterSave(pendingReplay);
              }}
              onSubmitBatch={handleQuickLogBatch}
              onUpdateScore={async (payload) => {
                const targetEntry =
                  editingEntry && editingEntry.id === payload.entryId
                    ? editingEntry
                    : entries.find((e) => e.id === payload.entryId) || null;
                const replayMonthKey = targetEntry
                  ? toMonthKey(targetEntry.createdAt?.toMillis?.() ?? Date.now())
                  : selectedMonth;
                const pendingReplay = targetEntry
                  ? buildScoreReplayPayload({
                      members,
                      entries,
                      monthKey: replayMonthKey,
                      memberId: targetEntry.memberId,
                      memberName: targetEntry.memberName,
                      items: [
                        {
                          metricId: payload.metricId,
                          metricName: payload.metricName,
                          basePoints: payload.basePoints,
                          multiplier: payload.multiplier,
                        },
                      ],
                      editedEntry: {
                        entryId: payload.entryId,
                        metricId: payload.metricId,
                        metricName: payload.metricName,
                        basePoints: payload.basePoints,
                        multiplier: payload.multiplier,
                      },
                    })
                  : null;
                await updateScoreEntry({
                  boardId,
                  ...payload,
                  editedByAccountId: session.accountId,
                });
                if (pendingReplay) {
                  triggerReplayAfterSave(pendingReplay);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Add Teammate Modal (Admin only) */}
      {showAddMemberModal && session && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
        >
          <form
            onSubmit={handleAddMemberModalSubmit}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Add Teammate to Board</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowAddMemberModal(false)}
                className="p-2 -mr-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="modal-member-name" className="block text-xs font-medium text-slate-700 mb-1">
                Name <span className="text-red-600">*</span>
              </label>
              <input
                id="modal-member-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="e.g. Rohan Mehta"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
            <div>
              <label htmlFor="modal-member-role" className="block text-xs font-medium text-slate-700 mb-1">
                Desk or Role <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="modal-member-role"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_ROLE_LEN}
                value={newMemberRole}
                onChange={(e) => setNewMemberRole(e.target.value)}
                placeholder="e.g. Executive Search, GCC Desk"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingMemberModal}
                className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60"
              >
                {addingMemberModal ? 'Adding...' : 'Add Teammate'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Board Modal */}
      {showNewBoardModal && session && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
        >
          <form
            onSubmit={handleCreateNewBoard}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Create New Board</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowNewBoardModal(false)}
                className="p-2 -mr-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="new-board-name" className="block text-xs font-medium text-slate-700 mb-1">
                Board Name <span className="text-red-600">*</span>
              </label>
              <input
                id="new-board-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.MAX_BOARD_NAME_LEN}
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                placeholder="e.g. Executive Search Desk, GCC Hiring Pod"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
            <div>
              <label htmlFor="new-board-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="new-board-desc"
                rows={2}
                maxLength={VALIDATION_LIMITS.MAX_BOARD_DESC_LEN}
                value={newBoardDesc}
                onChange={(e) => setNewBoardDesc(e.target.value)}
                placeholder="Short summary for teammates who open the link"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewBoardModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingBoard}
                className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60"
              >
                {creatingBoard ? 'Creating...' : 'Create Board'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Email + Name Login Modal */}
      {showLoginModal && (
        <LoginModal
          promptReason={loginPromptReason}
          onClose={() => {
            setShowLoginModal(false);
            setPendingAction(null);
          }}
          onLogin={handleLogin}
        />
      )}

      {/* Account Settings & Delete Account Modal */}
      {showAccountModal && session && (
        <AccountModal
          session={session}
          initialFocusSection={accountFocusSection}
          hasUnsavedDraft={hasQuickScoreDraft(boardId, session.accountId)}
          onClose={() => {
            setShowAccountModal(false);
            setAccountFocusSection('profile');
          }}
          onUpdateProfile={async ({ name, department }) => {
            const updated = await updateAccountProfile({
              session,
              name,
              department,
              currentBoardId: boardId,
            });
            setSession(updated);
          }}
          onSetPassword={async (newPassword) => {
            const updated = await setAccountPassword({ session, newPassword });
            setSession(updated);
          }}
          onChangePassword={async ({ currentPassword, newPassword }) => {
            const updated = await changeAccountPassword({
              session,
              currentPassword,
              newPassword,
            });
            setSession(updated);
          }}
          onSignOut={handleSignOut}
          onDeleteAccount={handleDeleteAccount}
        />
      )}
      {session && ownCfColumn && missedCheckInDays.length > 0 && (
        <LeaveCheckInModal
          memberName={ownCfColumn.displayName}
          missedDays={missedCheckInDays}
          fullDayTarget={cfConfig.fullDayTarget}
          halfDayTarget={cfConfig.halfDayTarget}
          onSubmit={async (items) => {
            await submitLeaveCheckInBatch({
              boardId,
              columnId: ownCfColumn.columnId,
              memberName: ownCfColumn.displayName,
              actorAccountId: session.accountId,
              items,
            });
            checkInSnoozedKeysRef.current.add(`${boardId}:${session.accountId}`);
            setCheckInSnoozeTick((n) => n + 1);
          }}
          onSnooze={() => {
            checkInSnoozedKeysRef.current.add(`${boardId}:${session.accountId}`);
            setCheckInSnoozeTick((n) => n + 1);
          }}
        />
      )}
      <CelebrationOverlay
        event={celebrationEvent}
        onComplete={handleCelebrationComplete}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
