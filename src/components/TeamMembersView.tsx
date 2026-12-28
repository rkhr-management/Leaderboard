import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EA_DURATION, EA_EASE } from '../utils/motion';
import {
  Copy,
  Check,
  ExternalLink,
  FolderKanban,
  KeyRound,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  AdminPermissions,
  BoardMember,
  DEFAULT_BOARD_ID,
  PasswordResetRequest,
  ScoreBoard,
  VALIDATION_LIMITS,
  WorkspaceProfile,
} from '../types';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  hasLegacyFullAdminAccess,
  resolveAccountAdminPermissions,
  summarizeAdminPermissions,
} from '../utils/adminPermissions';
import { AdminAccessModal, AdminAccessModalTarget } from './AdminAccessModal';

interface TeamMembersViewProps {
  members: BoardMember[];
  workspaceProfiles?: WorkspaceProfile[];
  boards: ScoreBoard[];
  currentBoardId: string;
  currentAccountId: string | null;
  currentUserName?: string | null;
  isCurrentUserOnBoard?: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  shareUrl: string;
  passwordResetRequests?: PasswordResetRequest[];
  onApproveResetRequest?: (request: PasswordResetRequest) => Promise<void>;
  onDismissResetRequest?: (request: PasswordResetRequest) => Promise<void>;
  onJoinBoard?: () => Promise<void>;
  onRestoreProfile?: (profile: WorkspaceProfile) => Promise<void>;
  onToggleProfileAdmin?: (
    profile: WorkspaceProfile,
    nextIsAdmin: boolean,
    adminPermissions?: AdminPermissions
  ) => Promise<void>;
  onRemoveProfile?: (profile: WorkspaceProfile) => Promise<void>;
  onAddMember: (name: string, role: string, email?: string) => Promise<BoardMember>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onToggleMemberAdmin: (
    memberId: string,
    nextIsAdmin: boolean,
    adminPermissions?: AdminPermissions
  ) => Promise<void>;
  onSwitchBoard: (boardId: string) => void;
  onDeleteBoard: (boardId: string) => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const TeamMembersView: React.FC<TeamMembersViewProps> = ({
  members,
  workspaceProfiles = [],
  boards,
  currentBoardId,
  currentAccountId,
  currentUserName = null,
  isCurrentUserOnBoard = false,
  isAdmin,
  isPrimaryAdmin,
  shareUrl,
  passwordResetRequests = [],
  onApproveResetRequest,
  onDismissResetRequest,
  onJoinBoard,
  onRestoreProfile,
  onToggleProfileAdmin,
  onRemoveProfile,
  onAddMember,
  onDeleteMember,
  onToggleMemberAdmin,
  onSwitchBoard,
  onDeleteBoard,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [joiningSelf, setJoiningSelf] = useState(false);
  const [restoringAccountId, setRestoringAccountId] = useState<string | null>(null);
  const [togglingProfileAdminId, setTogglingProfileAdminId] = useState<string | null>(null);
  const [confirmRemoveProfileId, setConfirmRemoveProfileId] = useState<string | null>(null);
  const [removingProfileId, setRemovingProfileId] = useState<string | null>(null);
  const [addNoticeMsg, setAddNoticeMsg] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [togglingAdminId, setTogglingAdminId] = useState<string | null>(null);
  const [adminEditor, setAdminEditor] = useState<
    | { kind: 'member'; member: BoardMember }
    | { kind: 'profile'; profile: WorkspaceProfile }
    | null
  >(null);
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);
  const [deletingBoardId, setDeletingBoardId] = useState<string | null>(null);
  const [boardErrorMsg, setBoardErrorMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const [resolvingResetId, setResolvingResetId] = useState<string | null>(null);
  const [resetErrorMsg, setResetErrorMsg] = useState<string | null>(null);
  const [resetNoticeMsg, setResetNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const pendingResets = passwordResetRequests.filter((r) => r.status === 'pending');
  const recentResolvedResets = passwordResetRequests
    .filter((r) => r.status !== 'pending')
    .slice(0, 5);

  const formatResetTime = (req: PasswordResetRequest): string => {
    const ms = req.updatedAt?.toMillis?.() || req.createdAt?.toMillis?.();
    if (!ms) return 'Just now';
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const handleApproveReset = async (req: PasswordResetRequest) => {
    if (!onApproveResetRequest) return;
    setResolvingResetId(req.requestId);
    setResetErrorMsg(null);
    setResetNoticeMsg(null);
    try {
      await onApproveResetRequest(req);
      setResetNoticeMsg(`Unlocked ${req.requesterName}'s account so they can pick a new password.`);
    } catch (err) {
      setResetErrorMsg(err instanceof Error ? err.message : 'Unable to approve reset request.');
    } finally {
      setResolvingResetId(null);
    }
  };

  const handleDismissReset = async (req: PasswordResetRequest) => {
    if (!onDismissResetRequest) return;
    setResolvingResetId(req.requestId);
    setResetErrorMsg(null);
    setResetNoticeMsg(null);
    try {
      await onDismissResetRequest(req);
      setResetNoticeMsg(`Dismissed request from ${req.requesterName}.`);
    } catch (err) {
      setResetErrorMsg(err instanceof Error ? err.message : 'Unable to dismiss reset request.');
    } finally {
      setResolvingResetId(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const primaryAdminMember = members.find(
    (m) => m.linkedAccountId === ADMIN_ACCOUNT_ID || m.id === `member-${ADMIN_ACCOUNT_ID}`
  );
  const delegatedAdmins = members.filter(
    (m) =>
      m.isAdmin === true &&
      m.linkedAccountId !== ADMIN_ACCOUNT_ID &&
      m.id !== `member-${ADMIN_ACCOUNT_ID}`
  );

  const boardAccountIds = new Set(
    members
      .map((m) => m.linkedAccountId || (m.id.startsWith('member-acct-') ? m.id.slice('member-'.length) : ''))
      .filter(Boolean)
  );
  const offBoardProfiles = workspaceProfiles.filter((p) => !boardAccountIds.has(p.accountId));
  const offBoardAdmins = offBoardProfiles.filter(
    (p) => p.accountId !== ADMIN_ACCOUNT_ID && p.isAdmin === true
  );

  const handleRestoreProfile = async (profile: WorkspaceProfile) => {
    if (!onRestoreProfile) return;
    setRestoringAccountId(profile.accountId);
    setErrorMsg(null);
    try {
      await onRestoreProfile(profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add teammate to board.');
    } finally {
      setRestoringAccountId(null);
    }
  };

  const openProfileAdminEditor = (profile: WorkspaceProfile) => {
    if (!isPrimaryAdmin || !onToggleProfileAdmin) return;
    setErrorMsg(null);
    setAdminEditor({ kind: 'profile', profile });
  };

  const handleConfirmRemoveProfile = async (profile: WorkspaceProfile) => {
    if (!isAdmin || !onRemoveProfile || profile.accountId === ADMIN_ACCOUNT_ID) return;
    setRemovingProfileId(profile.accountId);
    setErrorMsg(null);
    try {
      await onRemoveProfile(profile);
      setConfirmRemoveProfileId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove account.');
    } finally {
      setRemovingProfileId(null);
    }
  };

  const handleJoinSelf = async () => {
    if (!onJoinBoard) return;
    setJoiningSelf(true);
    setErrorMsg(null);
    try {
      await onJoinBoard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add your profile to the board.');
    } finally {
      setJoiningSelf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName && !cleanEmail) {
      setErrorMsg('Please enter a teammate name (or email of an existing account).');
      return;
    }
    setAdding(true);
    setErrorMsg(null);
    setAddNoticeMsg(null);
    try {
      const added = await onAddMember(cleanName, role.trim(), cleanEmail || undefined);
      setName('');
      setRole('');
      setEmail('');
      setAddNoticeMsg(
        cleanEmail
          ? `Linked ${added.name} to their account on this board.`
          : `Added ${added.name} to this board.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add teammate.');
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmDelete = async (memberId: string) => {
    setRemovingId(memberId);
    setErrorMsg(null);
    try {
      await onDeleteMember(memberId);
      setConfirmRemoveId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove teammate.');
    } finally {
      setRemovingId(null);
    }
  };

  const openMemberAdminEditor = (member: BoardMember) => {
    if (!isPrimaryAdmin) return;
    setErrorMsg(null);
    setAdminEditor({ kind: 'member', member });
  };

  const getMemberPermissionSummary = (member: BoardMember): string => {
    const accountId =
      member.linkedAccountId ||
      (member.id.startsWith('member-acct-') ? member.id.slice('member-'.length) : '');
    const profile = accountId
      ? workspaceProfiles.find((p) => p.accountId === accountId)
      : undefined;
    const rawMap = profile?.adminPermissions ?? member.adminPermissions;
    const resolved = resolveAccountAdminPermissions({
      isPrimary: false,
      isAdmin: true,
      adminPermissions: rawMap,
    });
    return summarizeAdminPermissions(resolved, {
      isLegacy: hasLegacyFullAdminAccess(true, rawMap),
    });
  };

  const getProfilePermissionSummary = (profile: WorkspaceProfile): string => {
    const resolved = resolveAccountAdminPermissions({
      isPrimary: false,
      isAdmin: true,
      adminPermissions: profile.adminPermissions,
    });
    return summarizeAdminPermissions(resolved, {
      isLegacy: hasLegacyFullAdminAccess(true, profile.adminPermissions),
    });
  };

  const adminModalTarget: AdminAccessModalTarget | null = adminEditor
    ? adminEditor.kind === 'member'
      ? (() => {
          const m = adminEditor.member;
          const accountId =
            m.linkedAccountId ||
            (m.id.startsWith('member-acct-') ? m.id.slice('member-'.length) : '');
          const profile = accountId
            ? workspaceProfiles.find((p) => p.accountId === accountId)
            : undefined;
          const rawMap = profile?.adminPermissions ?? m.adminPermissions;
          const isLegacy = hasLegacyFullAdminAccess(m.isAdmin === true, rawMap);
          return {
            name: m.name,
            subtitle: m.role || 'Teammate',
            isCurrentlyAdmin: m.isAdmin === true,
            isLegacyFullAccess: isLegacy,
            initialPermissions:
              m.isAdmin === true
                ? resolveAccountAdminPermissions({
                    isPrimary: false,
                    isAdmin: true,
                    adminPermissions: rawMap,
                  })
                : { ...DEFAULT_ADMIN_PERMISSIONS },
          };
        })()
      : (() => {
          const p = adminEditor.profile;
          const isLegacy = hasLegacyFullAdminAccess(p.isAdmin === true, p.adminPermissions);
          return {
            name: p.name,
            subtitle: `${p.department || 'Teammate'} · Off leaderboard`,
            isCurrentlyAdmin: p.isAdmin === true,
            isLegacyFullAccess: isLegacy,
            initialPermissions:
              p.isAdmin === true
                ? resolveAccountAdminPermissions({
                    isPrimary: false,
                    isAdmin: true,
                    adminPermissions: p.adminPermissions,
                  })
                : { ...DEFAULT_ADMIN_PERMISSIONS },
          };
        })()
    : null;

  const handleSaveAdminPermissions = async (permissions: AdminPermissions) => {
    if (!adminEditor) return;
    if (adminEditor.kind === 'member') {
      setTogglingAdminId(adminEditor.member.id);
      try {
        await onToggleMemberAdmin(adminEditor.member.id, true, permissions);
      } finally {
        setTogglingAdminId(null);
      }
    } else if (onToggleProfileAdmin) {
      setTogglingProfileAdminId(adminEditor.profile.accountId);
      try {
        await onToggleProfileAdmin(adminEditor.profile, true, permissions);
      } finally {
        setTogglingProfileAdminId(null);
      }
    }
  };

  const handleRevokeAdminAccess = async () => {
    if (!adminEditor) return;
    if (adminEditor.kind === 'member') {
      setTogglingAdminId(adminEditor.member.id);
      try {
        await onToggleMemberAdmin(adminEditor.member.id, false);
      } finally {
        setTogglingAdminId(null);
      }
    } else if (onToggleProfileAdmin) {
      setTogglingProfileAdminId(adminEditor.profile.accountId);
      try {
        await onToggleProfileAdmin(adminEditor.profile, false);
      } finally {
        setTogglingProfileAdminId(null);
      }
    }
  };

  const handleConfirmDeleteBoard = async (targetBoardId: string) => {
    if (!isAdmin) return;
    setDeletingBoardId(targetBoardId);
    setBoardErrorMsg(null);
    try {
      await onDeleteBoard(targetBoardId);
      setConfirmDeleteBoardId(null);
    } catch (err) {
      setBoardErrorMsg(err instanceof Error ? err.message : 'Unable to delete board.');
    } finally {
      setDeletingBoardId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        <div className="ea-card rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-[#f9fafc] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-[#0f2942] shrink-0" />
              <h2 className="text-sm font-bold text-[#0f2942] truncate">
                Board Admins ({1 + delegatedAdmins.length + offBoardAdmins.length})
              </h2>
            </div>
            {currentAccountId && !isCurrentUserOnBoard && onJoinBoard && (
              <button
                type="button"
                disabled={joiningSelf}
                onClick={handleJoinSelf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2942] rounded-xl hover:bg-[#163a5f] disabled:opacity-60 whitespace-nowrap shrink-0 rk-press"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{joiningSelf ? 'Adding...' : 'Add Myself to Board'}</span>
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {primaryAdminMember?.name || (isPrimaryAdmin && currentUserName) || 'Primary Admin'}
                  </p>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-white bg-[#0f2942] rounded-full">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    <span>Primary Admin</span>
                  </span>
                  {isPrimaryAdmin && (
                    <span className="text-xs font-semibold text-[#c81e1e]">· You</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {ADMIN_EMAIL}
                  {primaryAdminMember ? ' · On leaderboard' : ' · Not listed on leaderboard'}
                </p>
              </div>
              {!primaryAdminMember && isPrimaryAdmin && onJoinBoard && (
                <span className="text-[11px] font-semibold text-[#b45309] bg-[#fef3c7] border border-amber-200 px-2.5 py-0.5 rounded-full shrink-0">
                  Admin active · Hidden from board
                </span>
              )}
            </div>

            {delegatedAdmins.map((admin) => (
              <div
                key={`adm-${admin.id}`}
                className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-slate-900 truncate">{admin.name}</p>
                    <span className="text-xs font-medium text-[#0f2942]">· Admin</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {admin.role || 'Teammate'} · {getMemberPermissionSummary(admin)}
                  </p>
                </div>
                {isPrimaryAdmin && (
                  <button
                    type="button"
                    onClick={() => openMemberAdminEditor(admin)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f2942] bg-[#eef3f8] border border-slate-200 hover:bg-[#0f2942] hover:text-white hover:border-[#0f2942] rounded-lg transition-colors shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Edit Access</span>
                  </button>
                )}
              </div>
            ))}

            {offBoardAdmins.map((admin) => (
              <div
                key={`off-adm-${admin.accountId}`}
                className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-slate-900 truncate">{admin.name}</p>
                    <span className="text-xs font-medium text-[#0f2942]">· Admin</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {admin.department || 'Teammate'} · Off leaderboard · {getProfilePermissionSummary(admin)}
                  </p>
                </div>
                {isPrimaryAdmin && onToggleProfileAdmin && (
                  <button
                    type="button"
                    onClick={() => openProfileAdminEditor(admin)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f2942] bg-[#eef3f8] border border-slate-200 hover:bg-[#0f2942] hover:text-white hover:border-[#0f2942] rounded-lg transition-colors shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Edit Access</span>
                  </button>
                )}
              </div>
            ))}

            {delegatedAdmins.length === 0 && offBoardAdmins.length === 0 && (
              <div className="px-4 sm:px-5 py-2.5 text-xs text-slate-500">
                No extra admins on this board yet. Click <strong className="text-slate-700">Make Admin</strong> next to any teammate below.
              </div>
            )}
          </div>
        </div>

        <div className="ea-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#f9fafc] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0f2942]">
              Board Teammates ({members.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Teammates join automatically when they sign in with their email and name.
            </p>
          </div>
        </div>

        <AnimatePresence>
          {errorMsg && !adding && (
            <motion.div
              key="team-error-banner"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
              className="mx-5 mt-4 p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
            >
              {errorMsg}
            </motion.div>
          )}
        </AnimatePresence>

        {members.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No teammates listed yet. Share the link so teammates can sign in and join.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const isRowPrimaryAdmin =
                member.linkedAccountId === ADMIN_ACCOUNT_ID ||
                member.id === `member-${ADMIN_ACCOUNT_ID}`;
              const isDelegatedAdmin = !isRowPrimaryAdmin && member.isAdmin === true;
              const hasSignedInAccount = Boolean(
                member.linkedAccountId || member.id.startsWith('member-acct-')
              );
              const canDelete = isAdmin && (!isRowPrimaryAdmin || isPrimaryAdmin);
              const canManageAdmin = isPrimaryAdmin && !isRowPrimaryAdmin && hasSignedInAccount;
              const isConfirming = confirmRemoveId === member.id;
              const isRemoving = removingId === member.id;
              const isTogglingAdmin = togglingAdminId === member.id;
              return (
                <div
                  key={member.id}
                  className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f9fafc] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 ring-1 ring-black/5"
                      style={{ backgroundColor: member.avatarColor || '#0f2942' }}
                    >
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {member.name}
                        </p>
                        {isRowPrimaryAdmin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-white bg-[#0f2942] rounded-full">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>Primary Admin</span>
                          </span>
                        )}
                        {isDelegatedAdmin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-[#0f2942] bg-[#eef3f8] border border-slate-200 rounded-full">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>Admin</span>
                          </span>
                        )}
                        {currentAccountId && member.linkedAccountId === currentAccountId && (
                          <span className="text-xs font-semibold text-[#c81e1e]">· You</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {member.role || 'Teammate'}
                        {isDelegatedAdmin ? ` · ${getMemberPermissionSummary(member)}` : ''}
                        {isPrimaryAdmin && !isRowPrimaryAdmin && !hasSignedInAccount
                          ? ' · Must sign in before getting Admin'
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 ml-auto">
                    {canManageAdmin && !isConfirming && (
                      <button
                        type="button"
                        disabled={isTogglingAdmin}
                        onClick={() => openMemberAdminEditor(member)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors disabled:opacity-60 ${
                          isDelegatedAdmin
                            ? 'text-[#0F2942] bg-[#eef3f8] border-slate-200 hover:bg-[#0F2942] hover:text-white hover:border-[#0F2942]'
                            : 'text-[#0F2942] bg-slate-50 border-slate-300 hover:bg-[#0F2942] hover:text-white hover:border-[#0F2942]'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {isTogglingAdmin
                            ? 'Updating...'
                            : isDelegatedAdmin
                              ? 'Edit Access'
                              : 'Make Admin'}
                        </span>
                      </button>
                    )}

                    {canDelete && (
                      isConfirming ? (
                        <div className="flex flex-col items-end gap-1 rk-collapse-in">
                          {(isRowPrimaryAdmin || isDelegatedAdmin) && (
                            <span className="text-[11px] font-medium text-amber-800">
                              {isRowPrimaryAdmin
                                ? 'Removes from board & entries (keeps Primary Admin).'
                                : 'Removes from board, entries & Admin role.'}
                            </span>
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => setConfirmRemoveId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => handleConfirmDelete(member.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#C81E1E] rounded-md hover:bg-[#A61717] disabled:opacity-60"
                            >
                              {isRemoving ? 'Removing...' : 'Confirm Remove'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Remove ${member.name}`}
                          onClick={() => setConfirmRemoveId(member.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>

        {offBoardProfiles.length > 0 && (
          <div className="ea-card rounded-2xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-[#f9fafc]">
              <h2 className="text-sm font-bold text-[#0f2942]">
                Signed-In Accounts · Off Leaderboard ({offBoardProfiles.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                These accounts signed in before but are not currently on this board&apos;s leaderboard.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {offBoardProfiles.map((profile) => {
                const isProfilePrimary = profile.accountId === ADMIN_ACCOUNT_ID;
                const isProfileAdmin = !isProfilePrimary && profile.isAdmin === true;
                const isSelf = currentAccountId === profile.accountId;
                const busy = restoringAccountId === profile.accountId;
                const isTogglingAdmin = togglingProfileAdminId === profile.accountId;
                const isConfirming = confirmRemoveProfileId === profile.accountId;
                const isRemoving = removingProfileId === profile.accountId;
                const canToggleAdmin = isPrimaryAdmin && !isProfilePrimary && Boolean(onToggleProfileAdmin);
                const canRemove = isAdmin && !isProfilePrimary && Boolean(onRemoveProfile);
                return (
                  <div
                    key={profile.accountId}
                    className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f9fafc] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {getInitials(profile.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {profile.name}
                          </p>
                          {isProfilePrimary && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-white bg-[#0f2942] rounded-full">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Primary Admin</span>
                            </span>
                          )}
                          {isProfileAdmin && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-[#0f2942] bg-[#eef3f8] border border-slate-200 rounded-full">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Admin</span>
                            </span>
                          )}
                          {isSelf && (
                            <span className="text-xs font-semibold text-[#c81e1e]">· You</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {profile.department || 'Teammate'}
                          {isProfileAdmin ? ` · ${getProfilePermissionSummary(profile)}` : ''}
                          {profile.hasPassword === false ? ' · No password yet' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 ml-auto">
                      {!isConfirming && canToggleAdmin && (
                        <button
                          type="button"
                          disabled={isTogglingAdmin}
                          onClick={() => openProfileAdminEditor(profile)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border text-[#0f2942] bg-[#eef3f8] border-slate-200 hover:bg-[#0f2942] hover:text-white hover:border-[#0f2942] transition-colors disabled:opacity-60"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {isTogglingAdmin
                              ? 'Updating...'
                              : isProfileAdmin
                                ? 'Edit Access'
                                : 'Make Admin'}
                          </span>
                        </button>
                      )}

                      {!isConfirming && isAdmin && onRestoreProfile && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRestoreProfile(profile)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0f2942] bg-[#eef3f8] border border-slate-200 hover:bg-[#0f2942] hover:text-white hover:border-[#0f2942] rounded-lg transition-colors disabled:opacity-60 shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{busy ? 'Adding...' : 'Add to Board'}</span>
                        </button>
                      )}

                      {canRemove && (
                        isConfirming ? (
                          <div className="flex flex-col items-end gap-1 rk-collapse-in">
                            <span className="text-[11px] font-medium text-amber-800">
                              Deletes account from directory{isProfileAdmin ? ' & revokes Admin' : ''}.
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isRemoving}
                                onClick={() => setConfirmRemoveProfileId(null)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isRemoving}
                                onClick={() => handleConfirmRemoveProfile(profile)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#c81e1e] rounded-lg hover:bg-[#a61717] disabled:opacity-60"
                              >
                                {isRemoving ? 'Removing...' : 'Confirm Remove'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Remove ${profile.name}`}
                            onClick={() => setConfirmRemoveProfileId(profile.accountId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#c81e1e] bg-[#fef2f2] border border-red-200 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="ea-card rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-[#f9fafc]">
            <h2 className="text-base font-bold text-[#0f2942] flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#0f2942]" />
              <span>All Scoreboards ({boards.length})</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isPrimaryAdmin
                ? 'Switch between boards or delete old and new boards permanently.'
                : 'Switch between shared scoreboards on this workspace.'}
            </p>
          </div>

          <AnimatePresence>
            {boardErrorMsg && (
              <motion.div
                key="board-error-banner"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                className="mx-4 sm:mx-5 mt-4 p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
              >
                {boardErrorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {boards.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No boards found yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {boards.map((b) => {
                const isActive = b.id === currentBoardId;
                const isDefault = b.id === DEFAULT_BOARD_ID;
                const isConfirmingBoard = confirmDeleteBoardId === b.id;
                const isDeletingBoard = deletingBoardId === b.id;
                return (
                  <div
                    key={b.id}
                    className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isActive ? 'bg-[#eef3f8]/60' : 'hover:bg-[#f9fafc]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">{b.name}</p>
                        {isActive && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold text-[#059669] bg-[#ecfdf5] border border-emerald-200 rounded-full">
                            Open
                          </span>
                        )}
                        {isDefault && (
                          <span className="px-2 py-0.5 text-[10px] font-medium text-slate-600 bg-[#f1f5f9] border border-slate-200 rounded-full">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono truncate mt-0.5">{b.id}</p>
                    </div>

                    <div className="flex items-center justify-end gap-2 shrink-0">
                      {!isActive && !isConfirmingBoard && (
                        <button
                          type="button"
                          onClick={() => onSwitchBoard(b.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0f2942] bg-white border border-slate-200 rounded-lg hover:bg-[#eef3f8] transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open</span>
                        </button>
                      )}

                      {isPrimaryAdmin &&
                        (isConfirmingBoard ? (
                          <div className="flex items-center gap-1.5 rk-collapse-in">
                            <button
                              type="button"
                              disabled={isDeletingBoard}
                              onClick={() => setConfirmDeleteBoardId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isDeletingBoard}
                              onClick={() => handleConfirmDeleteBoard(b.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#c81e1e] rounded-lg hover:bg-[#a61717] disabled:opacity-60"
                            >
                              {isDeletingBoard ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete board ${b.name}`}
                            onClick={() => {
                              setConfirmDeleteBoardId(b.id);
                              setBoardErrorMsg(null);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#c81e1e] bg-[#fef2f2] border border-red-200 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-5">
        {(isPrimaryAdmin || isAdmin) && (
          <div className="ea-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-[#f9fafc] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="w-4 h-4 text-[#c81e1e] shrink-0" />
                <h3 className="text-base font-bold text-[#0f2942] truncate">
                  Password Reset Requests
                </h3>
              </div>
              {pendingResets.length > 0 && (
                <span className="px-2 py-0.5 text-xs font-semibold text-white bg-[#c81e1e] rounded-full tabular-nums shrink-0">
                  {pendingResets.length}
                </span>
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <AnimatePresence>
                {resetErrorMsg && (
                  <motion.div
                    key="reset-error-banner"
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                    className="p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
                  >
                    {resetErrorMsg}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {resetNoticeMsg && (
                  <motion.div
                    key="reset-notice-banner"
                    role="status"
                    initial={{ opacity: 0, y: -4, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.99 }}
                    transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                    className="p-2.5 rounded-xl bg-[#ecfdf5] border border-emerald-200 text-xs text-emerald-900"
                  >
                    {resetNoticeMsg}
                  </motion.div>
                )}
              </AnimatePresence>

              {pendingResets.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No pending forgot-password requests right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingResets.map((req) => {
                    const busy = resolvingResetId === req.requestId;
                    return (
                      <div
                        key={req.requestId}
                        className="p-3.5 rounded-xl bg-[#f9fafc] border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {req.requesterName}
                            </p>
                            <p className="text-[11px] text-slate-500">{formatResetTime(req)}</p>
                          </div>
                          <span className="text-[10px] font-semibold text-[#b45309] bg-[#fef3c7] border border-amber-200 px-2 py-0.5 rounded-full">
                            Pending
                          </span>
                        </div>
                        {req.note && (
                          <p className="text-xs text-slate-700 leading-relaxed break-words">
                            &ldquo;{req.note}&rdquo;
                          </p>
                        )}
                        <div className="flex items-center justify-end gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDismissReset(req)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-60"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApproveReset(req)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2942] rounded-lg hover:bg-[#163a5f] disabled:opacity-60 rk-press"
                          >
                            {busy ? 'Updating...' : 'Approve (Unlock)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {recentResolvedResets.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Recent
                  </p>
                  {recentResolvedResets.map((req) => (
                    <div
                      key={req.requestId}
                      className="flex items-center justify-between gap-2 text-xs text-slate-600"
                    >
                      <span className="truncate">{req.requesterName}</span>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          req.status === 'approved' ? 'text-[#059669]' : 'text-slate-500'
                        }`}
                      >
                        {req.status === 'approved' ? 'Unlocked' : 'Dismissed'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {isAdmin ? (
          <form
            onSubmit={handleSubmit}
            className="ea-card rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0f2942]" />
              <h3 className="text-base font-bold text-[#0f2942]">Add Teammate (Admin)</h3>
            </div>

            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  key="add-member-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                  className="p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
                >
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {addNoticeMsg && (
                <motion.div
                  key="add-member-notice"
                  role="status"
                  initial={{ opacity: 0, y: -4, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.99 }}
                  transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                  className="p-2.5 rounded-xl bg-[#ecfdf5] border border-emerald-200 text-xs text-emerald-900"
                >
                  {addNoticeMsg}
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="team-member-email" className="block text-xs font-medium text-slate-700 mb-1">
                Account Email <span className="text-slate-400 font-normal">(optional · to link or restore)</span>
              </label>
              <input
                id="team-member-email"
                type="email"
                maxLength={VALIDATION_LIMITS.MAX_EMAIL_LEN}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. teammate@rkhrm.com"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Enter a signed-in teammate&apos;s email to restore them and enable Make Admin.
              </p>
            </div>

            <div>
              <label htmlFor="team-member-name" className="block text-xs font-medium text-slate-700 mb-1">
                Teammate Name {email.trim() ? <span className="text-slate-400 font-normal">(optional)</span> : <span className="text-[#c81e1e]">*</span>}
              </label>
              <input
                id="team-member-name"
                type="text"
                required={!email.trim()}
                maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rohan Mehta"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
              />
            </div>

            <div>
              <label htmlFor="team-member-role" className="block text-xs font-medium text-slate-700 mb-1">
                Desk or Role <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="team-member-role"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_ROLE_LEN}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Executive Search, Pharma & GCC Desk"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
              />
            </div>

            <button
              type="submit"
              disabled={adding}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f2942] rounded-xl hover:bg-[#163a5f] disabled:opacity-60 transition-colors rk-press"
            >
              <Plus className="w-4 h-4" />
              <span>{adding ? 'Adding...' : email.trim() ? 'Link & Add to Board' : 'Add to Board'}</span>
            </button>
          </form>
        ) : (
          <div className="ea-card rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-[#0f2942]">
              <Shield className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-bold">Team Permissions</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Teammates are added automatically when they sign in with their email and name.
              Only <span className="font-mono text-[#0f2942]">{ADMIN_EMAIL}</span> can grant or
              revoke Admin access and delete boards.
            </p>
          </div>
        )}

        <div className="ea-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0f2942]">Share Board Link</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Anyone with this link can view the live leaderboard, top 3 rankings, and day-wise
            scores immediately—and sign in with their name and email to track their own score.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Shareable board URL"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#f9fafc] border border-slate-200 rounded-xl text-slate-700"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0f2942] bg-white border border-slate-200 rounded-xl hover:bg-[#eef3f8] transition-colors whitespace-nowrap shrink-0 rk-press"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      <AdminAccessModal
        target={adminModalTarget}
        onClose={() => setAdminEditor(null)}
        onSave={handleSaveAdminPermissions}
        onRevoke={handleRevokeAdminAccess}
      />
    </div>
  );
};
