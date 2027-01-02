import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Check,
  Copy,
  FolderPlus,
  KeyRound,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { isDemoMode } from './firebase';
import { AppShell, type AppShellUser } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginModal } from './components/LoginModal';
import { AccountModal } from './components/AccountModal';
import {
  clearQuickScoreDraft,
  hasQuickScoreDraft,
  QuickScoreStrip,
} from './components/QuickScoreStrip';
import { LeaderboardView } from './components/LeaderboardView';
import { BadgesShowcaseView } from './components/BadgesShowcaseView';
import { HowToUseView } from './components/HowToUseView';
import { AdminInsightsView } from './components/AdminInsightsView';
import { ScoreLoggerPanel } from './components/ScoreLoggerPanel';
import { ActivityFeed } from './components/ActivityFeed';
import { ScoreRulesView } from './components/ScoreRulesView';
import { TeamMembersView } from './components/TeamMembersView';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import {
  addBoardMember,
  addBoardMetric,
  applyRecruitmentStagePresets,
  approvePasswordResetRequest,
  authenticateOrCreateAccount,
  changeAccountPassword,
  createNewBoard,
  deleteAccountAndAllData,
  deleteBoard,
  deleteBoardMember,
  deleteBoardMetric,
  deleteScoreEntry,
  dismissPasswordResetRequest,
  ensureBoardInitialized,
  loadStoredSession,
  LoginAuthMode,
  logScoreBatch,
  logScoreEntry,
  removeWorkspaceAccount,
  sanitizeId,
  saveStoredSession,
  setAccountPassword,
  setMemberAdminStatus,
  setWorkspaceProfileAdminStatus,
  subscribeToBoard,
  subscribeToEntries,
  subscribeToMembers,
  subscribeToMetrics,
  subscribeToPasswordResetRequests,
  subscribeToSharedBoards,
  subscribeToWorkspaceProfiles,
  updateAccountProfile,
  updateBoardDetails,
  updateBoardMetric,
  updateScoreEntry,
  verifySessionExists,
} from './services/boardService';
import {
  AccountSession,
  ActiveTab,
  ADMIN_ACCOUNT_ID,
  AdminPermissions,
  BoardMember,
  BoardMetric,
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
  resolveEffectiveAdminPermissions,
  summarizeAdminPermissions,
} from './utils/adminPermissions';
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
import { EA_DURATION, EA_EASE, EA_SPRING } from './utils/motion';
import {
  getDemoAccounts,
  resetDemoData,
  switchDemoRole,
} from './services/demoStore';
import {
  getDemoRoleSubtitle,
  getInitials,
  readStoredDemoRole,
  resolveInitialDemoRole,
  resolveTabAfterRoleSwitch,
  writeStoredDemoRole,
} from './utils/demoRoleState';
import {
  buildTabUrl,
  type DemoRole,
  parseTabFromUrl,
} from './utils/navConfig';

function readBoardIdFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('board');
  return raw ? sanitizeId(raw) : DEFAULT_BOARD_ID;
}

function readTabFromUrl(): ActiveTab {
  return parseTabFromUrl(window.location.search, window.location.hash) ?? 'leaderboard';
}

function syncUrlForTab(
  tab: ActiveTab,
  targetBoardId: string,
  mode: 'push' | 'replace' = 'push'
): void {
  if (typeof window === 'undefined') return;
  const nextUrl = buildTabUrl(window.location.href, tab, {
    boardId: targetBoardId,
    defaultBoardId: DEFAULT_BOARD_ID,
  });
  if (nextUrl === window.location.href) return;
  if (mode === 'replace') {
    window.history.replaceState({}, '', nextUrl);
  } else {
    window.history.pushState({}, '', nextUrl);
  }
}

type ManageSection = 'rules' | 'team';

function MainApp() {
  const [demoRole, setDemoRole] = useState<DemoRole>(() => resolveInitialDemoRole());
  const [session, setSession] = useState<AccountSession | null>(() => {
    if (isDemoMode) {
      const storedRole = readStoredDemoRole();
      const targetRole = storedRole ?? 'admin';
      if (!storedRole) {
        writeStoredDemoRole(targetRole);
      }
      return switchDemoRole(targetRole);
    }
    return loadStoredSession();
  });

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

  const isPrimary = useMemo(() => isPrimaryAdmin(session), [session]);
  const isAdmin = useMemo(
    () => isScoreAdmin(session, members, workspaceProfiles),
    [session, members, workspaceProfiles]
  );
  const adminPermissions = useMemo(
    () => resolveEffectiveAdminPermissions(session, members, workspaceProfiles),
    [session, members, workspaceProfiles]
  );
  const canScoreAll = adminPermissions.leaderboardScoring;
  const canViewInsights = adminPermissions.insights;
  const canManageTeam = adminPermissions.teamManagement;
  const canManageRules = adminPermissions.rulesAndSettings;
  const canDeleteEntries = adminPermissions.deleteEntries;

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => readTabFromUrl());
  const [manageSection, setManageSection] = useState<ManageSection>('rules');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [scoreModalMemberId, setScoreModalMemberId] = useState<string | undefined>(undefined);
  const [editingEntry, setEditingEntry] = useState<ScoreEntry | null>(null);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [quickScoreExpandSeq, setQuickScoreExpandSeq] = useState(0);
  const [draftClearSeq, setDraftClearSeq] = useState(0);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [addingMemberModal, setAddingMemberModal] = useState(false);

  const [showNewBoardModal, setShowNewBoardModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);

  const [linkCopied, setLinkCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEvent | null>(null);
  const [activeReplay, setActiveReplay] = useState<ScoreReplayPayload | null>(null);
  const confettiTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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
      syncUrlForTab('leaderboard', boardId, 'push');
      setSelectedMonth(payload.monthKey);

      if (payload.isDeduction) {
        playScoreFeedback({ enabled: soundEnabledRef.current, kind: 'deduction' });
        return;
      }

      if (payload.deltaPoints === 0) {
        return;
      }

      const isMajor =
        payload.rankDelta > 0 ||
        payload.newlyEarnedBadges.length > 0 ||
        payload.crossedMilestone !== null ||
        payload.hasPlacement ||
        payload.claimedFirstPlace;

      if (!isMajor) {
        playScoreFeedback({ enabled: soundEnabledRef.current, kind: 'tap' });
        return;
      }

      const climaxKind = payload.claimedFirstPlace
        ? 'crown'
        : payload.rankDelta > 0
          ? 'rankUp'
          : 'major';

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const fire = () => {
        playScoreFeedback({ enabled: soundEnabledRef.current, kind: climaxKind });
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
    },
    [boardId]
  );

  const handleClearReplay = useCallback(() => {
    if (confettiTimerRef.current !== null) {
      window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = null;
    }
    setActiveReplay(null);
  }, []);

  const hasMountedTabRef = useRef(false);

  const handleNavigateTab = useCallback(
    (tab: ActiveTab) => {
      if (tab !== 'leaderboard') {
        handleClearReplay();
        setQuickScoreExpandSeq(0);
      }
      setActiveTab(tab);
      syncUrlForTab(tab, boardId, 'push');
    },
    [boardId, handleClearReplay]
  );

  useEffect(() => {
    if (!hasMountedTabRef.current) {
      hasMountedTabRef.current = true;
      return;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      saveSoundEnabled(next);
      if (next) {
        playScoreFeedback({ enabled: true, kind: 'toggle' });
      }
      return next;
    });
  };

  useEffect(() => {
    const onPopState = () => {
      setBoardId(readBoardIdFromUrl());
      const nextTab = readTabFromUrl();
      if (nextTab !== 'leaderboard') {
        handleClearReplay();
        setQuickScoreExpandSeq(0);
      }
      setActiveTab(nextTab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleClearReplay]);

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
        const nextHasPassword = isDemoMode
          ? Boolean(record.hasPassword)
          : Boolean(record.hasPassword && record.passwordSalt && record.passwordHash);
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

  const handleSwitchDemoRole = useCallback(
    (nextRole: DemoRole) => {
      if (!isDemoMode) return;
      writeStoredDemoRole(nextRole);
      setDemoRole(nextRole);
      const nextSession = switchDemoRole(nextRole);
      setSession(nextSession);
      setActiveTab((prev) => {
        const nextTab = resolveTabAfterRoleSwitch(prev, nextRole);
        if (nextTab !== prev) {
          syncUrlForTab(nextTab, boardId, 'replace');
        }
        return nextTab;
      });
      const matched = getDemoAccounts().find((a) => a.role === nextRole);
      showToast(`Switched to ${matched?.label ?? nextRole}`);
    },
    [boardId, showToast]
  );

  const handleResetDemoData = useCallback(() => {
    if (!isDemoMode) return;
    resetDemoData();
    const nextSession = switchDemoRole(demoRole);
    setSession(nextSession);
    setBoardRefreshKey((k) => k + 1);
    showToast('Demo data regenerated');
  }, [demoRole, showToast]);

  const switchBoard = (nextId: string) => {
    if (nextId === '__new__') {
      openNewBoardFlow();
      return;
    }
    const clean = sanitizeId(nextId);
    syncUrlForTab('leaderboard', clean, 'push');
    handleClearReplay();
    setBoardId(clean);
    setActiveTab('leaderboard');
  };

  const boardShareUrl = useMemo(
    () =>
      buildTabUrl(window.location.href, 'leaderboard', {
        boardId,
        defaultBoardId: DEFAULT_BOARD_ID,
      }),
    [boardId]
  );

  const shareUrl = useMemo(
    () =>
      buildTabUrl(window.location.href, activeTab, {
        boardId,
        defaultBoardId: DEFAULT_BOARD_ID,
      }),
    [activeTab, boardId]
  );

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
      role: '',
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
    setScoreModalMemberId(canScoreAll ? memberId : `member-${session.accountId}`);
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
    if (!canScoreAll && !isOwn) {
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
    if (!canManageTeam) return;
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
    if (!session || !canManageTeam || !newMemberName.trim()) return;
    setAddingMemberModal(true);
    try {
      await addBoardMember({
        boardId,
        name: newMemberName.trim(),
        role: '',
        addedByAccountId: session.accountId,
      });
      setNewMemberName('');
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

  const handleToggleMemberAdmin = async (
    memberId: string,
    nextIsAdmin: boolean,
    nextPermissions?: AdminPermissions
  ) => {
    if (!isPrimary) return;
    const target = members.find((m) => m.id === memberId);
    await setMemberAdminStatus({
      boardId,
      memberId,
      isAdmin: nextIsAdmin,
      linkedAccountId: target?.linkedAccountId,
      adminPermissions: nextIsAdmin ? nextPermissions : undefined,
    });
    showToast(
      nextIsAdmin
        ? `Updated admin access for ${target?.name || 'teammate'}.`
        : `Removed admin access for ${target?.name || 'teammate'}.`
    );
  };

  const handleDeleteMemberSafe = async (memberId: string) => {
    if (!canManageTeam) return;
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
    if (activeTab === 'insights' && !canViewInsights) {
      syncUrlForTab('leaderboard', boardId, 'replace');
      setActiveTab('leaderboard');
    }
  }, [activeTab, boardId, canViewInsights]);

  const pendingResetCount = useMemo(
    () => (canManageTeam ? passwordResetRequests.filter((r) => r.status === 'pending').length : 0),
    [canManageTeam, passwordResetRequests]
  );

  const shellUser = useMemo<AppShellUser | null>(() => {
    if (!session) return null;
    const subtitle = isDemoMode
      ? getDemoRoleSubtitle(demoRole)
      : isPrimary
        ? 'Primary Admin'
        : isAdmin
          ? summarizeAdminPermissions(adminPermissions)
          : 'Member';
    return {
      name: session.name,
      subtitle,
      initials: getInitials(session.name),
      isAdmin,
    };
  }, [session, demoRole, isPrimary, isAdmin, adminPermissions]);

  const handleOpenProfile = () => {
    if (!session) {
      requireLogin('Enter your name and email to sign in.');
      return;
    }
    setAccountFocusSection(session.hasPassword === false ? 'password' : 'profile');
    setShowAccountModal(true);
  };

  const canLogScore = !(isDemoMode && demoRole === 'viewer');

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
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleNavigateTab}
      isAdmin={canViewInsights}
      badges={{
        alerts: 0,
        resets: pendingResetCount,
      }}
      user={shellUser}
      onOpenProfile={handleOpenProfile}
      onQuickLogScore={() => openLogScoreFlow()}
      canLogScore={canLogScore}
      isDemoMode={isDemoMode}
      demoRole={demoRole}
      onSwitchDemoRole={isDemoMode ? handleSwitchDemoRole : undefined}
      onRegenerateDemoData={isDemoMode ? handleResetDemoData : undefined}
      brandTitle="PointLedger"
      brandSubtitle={board?.name || (boardInitializing ? 'Loading board...' : 'RK HR Management')}
      headerExtra={
        <button
          type="button"
          aria-label="Copy share link"
          onClick={handleCopyShareLink}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 rk-press whitespace-nowrap shrink-0"
        >
          {linkCopied ? (
            <Check key="share-ok" className="w-3.5 h-3.5 text-emerald-700 rk-pop-tick" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{linkCopied ? 'Copied' : 'Share'}</span>
        </button>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        {session && !isPrimary && !isDemoMode && session.hasPassword === false && (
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

        <motion.div
          key={activeTab}
          initial={{ opacity: 0.82, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: EA_EASE }}
        >
        {activeTab === 'leaderboard' && (
          <div>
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
              shareUrl={boardShareUrl}
              members={members}
              entries={entries}
              loading={boardInitializing}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              currentAccountId={session?.accountId || null}
              isAdmin={canScoreAll}
              canDeleteEntries={canDeleteEntries}
              canManageTeam={canManageTeam}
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
                  isAdmin={canScoreAll}
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  onRequireLogin={(reason) => requireLogin(reason)}
                  onQuickLogBatch={handleQuickLogBatch}
                  onOpenCustomScore={(memberId) => openLogScoreFlow(memberId)}
                  expandRequestSeq={quickScoreExpandSeq}
                  draftClearSeq={draftClearSeq}
                />
              }
            />
          </div>
        )}

        {activeTab === 'badges' && (
          <div key="tab-badges">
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
          <div key="tab-guide">
            <HowToUseView
              metrics={metrics}
              members={members}
              entries={entries}
              selectedMonth={selectedMonth}
              dailyTarget={board?.dailyTarget ?? VALIDATION_LIMITS.DEFAULT_DAILY_TARGET}
              currentAccountId={session?.accountId || null}
              isAdmin={isAdmin}
              onNavigate={(tab) => handleNavigateTab(tab)}
              onRequireLogin={(reason) => requireLogin(reason)}
            />
          </div>
        )}

        {activeTab === 'insights' && canViewInsights && (
          <div key="tab-insights">
            <AdminInsightsView
              members={members}
              metrics={metrics}
              entries={entries}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              loading={boardInitializing}
            />
          </div>
        )}

        {activeTab === 'activity' && (
          <div key="tab-activity">
            <ActivityFeed
              entries={entries}
              members={members}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              currentAccountId={session?.accountId || null}
              isAdmin={canScoreAll}
              canDeleteEntries={canDeleteEntries}
              onEditEntry={openEditEntryFlow}
              onDeleteEntry={(entryId) => deleteScoreEntry(boardId, entryId)}
              onRequireLogin={(reason) => requireLogin(reason)}
            />
          </div>
        )}

        {activeTab === 'manage' && (
          <div key="tab-manage" className="space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Management section"
                className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setManageSection('rules')}
                  className={`relative inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    manageSection === 'rules'
                      ? 'text-[#0F2942]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {manageSection === 'rules' && (
                    <motion.span
                      layoutId="manage-section-pill"
                      transition={EA_SPRING.snap}
                      className="absolute inset-0 bg-white rounded-md shadow-xs"
                    />
                  )}
                  <SlidersHorizontal className="relative z-10 w-3.5 h-3.5 shrink-0" />
                  <span className="relative z-10 truncate">Score Rules</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManageSection('team')}
                  className={`relative inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    manageSection === 'team'
                      ? 'text-[#0F2942]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {manageSection === 'team' && (
                    <motion.span
                      layoutId="manage-section-pill"
                      transition={EA_SPRING.snap}
                      className="absolute inset-0 bg-white rounded-md shadow-xs"
                    />
                  )}
                  <Users className="relative z-10 w-3.5 h-3.5 shrink-0" />
                  <span className="relative z-10 truncate">Teammates &amp; Boards</span>
                  {pendingResetCount > 0 && (
                    <span className="relative z-10 inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-bold text-white bg-[#C81E1E] rounded-full tabular-nums shrink-0">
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
                isAdmin={canManageRules}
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
                isAdmin={canManageTeam}
                isPrimaryAdmin={isPrimary}
                shareUrl={boardShareUrl}
                passwordResetRequests={passwordResetRequests}
                onApproveResetRequest={async (req) => {
                  if (!session || !canManageTeam) return;
                  await approvePasswordResetRequest({
                    requestId: req.requestId,
                    accountId: req.accountId,
                    adminAccountId: session.accountId,
                  });
                }}
                onDismissResetRequest={async (req) => {
                  if (!session || !canManageTeam) return;
                  await dismissPasswordResetRequest({
                    requestId: req.requestId,
                    adminAccountId: session.accountId,
                  });
                }}
                onJoinBoard={handleJoinBoard}
                onRestoreProfile={async (profile) => {
                  if (!session || !canManageTeam) return;
                  await addBoardMember({
                    boardId,
                    name: profile.name,
                    role: '',
                    linkedAccountId: profile.accountId,
                    addedByAccountId: session.accountId,
                  });
                }}
                onToggleProfileAdmin={async (profile, nextIsAdmin, nextPermissions) => {
                  if (!isPrimary) return;
                  await setWorkspaceProfileAdminStatus({
                    boardId,
                    accountId: profile.accountId,
                    isAdmin: nextIsAdmin,
                    adminPermissions: nextIsAdmin ? nextPermissions : undefined,
                  });
                  showToast(
                    nextIsAdmin
                      ? `Updated admin access for ${profile.name}.`
                      : `Removed admin access for ${profile.name}.`
                  );
                }}
                onRemoveProfile={async (profile) => {
                  if (!canManageTeam || profile.accountId === ADMIN_ACCOUNT_ID) return;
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
        </motion.div>

        {/* Quiet RK HR Management Footer */}
        <footer className="border-t border-slate-200/80 pt-5 mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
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
        </footer>
      </div>

      {/* Log / Edit Score Modal */}
      <AnimatePresence>
        {showScoreModal && session && (
          <motion.div
            key="score-modal-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
          >
            <div className="w-full max-w-2xl mx-auto max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl">
              <ScoreLoggerPanel
                boardId={boardId}
                members={members}
                metrics={metrics}
                scoringPolicy={board?.scoringPolicy || 'cumulative'}
                currentAccountId={session.accountId}
                currentUserEmail={session.email}
                isAdmin={canScoreAll}
                soundEnabled={soundEnabled}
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Teammate Modal (Admin only) */}
      <AnimatePresence>
        {showAddMemberModal && session && canManageTeam && (
          <motion.div
            key="add-member-modal-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
          >
            <motion.form
              onSubmit={handleAddMemberModalSubmit}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 10,
                scale: 0.98,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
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
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create New Board Modal */}
      <AnimatePresence>
        {showNewBoardModal && session && (
          <motion.div
            key="new-board-modal-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
          >
            <motion.form
              onSubmit={handleCreateNewBoard}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 10,
                scale: 0.98,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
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
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Email + Name Login Modal */}
      <AnimatePresence>
        {showLoginModal && (
          <LoginModal
            key="login-modal"
            promptReason={loginPromptReason}
            onClose={() => {
              setShowLoginModal(false);
              setPendingAction(null);
            }}
            onLogin={handleLogin}
          />
        )}
      </AnimatePresence>

      {/* Account Settings & Delete Account Modal */}
      <AnimatePresence>
        {showAccountModal && session && (
          <AccountModal
            key="account-modal"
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
            onClearDraft={() => {
              clearQuickScoreDraft(boardId, session.accountId);
              setDraftClearSeq((n) => n + 1);
              showToast('Quick Log draft cleared.');
            }}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
          />
        )}
      </AnimatePresence>
      <CelebrationOverlay
        event={celebrationEvent}
        onComplete={handleCelebrationComplete}
      />
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="app-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: EA_DURATION.tab, ease: EA_EASE }}
            className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2942] text-white text-xs font-semibold ea-shadow-float border border-white/10"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <MainApp />
      </ErrorBoundary>
    </MotionConfig>
  );
}
