import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, CheckCircle2, KeyRound, LogOut, Trash2, X } from 'lucide-react';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import { AccountSession, ADMIN_ACCOUNT_ID, ADMIN_EMAIL, isPrimaryAdmin, VALIDATION_LIMITS } from '../types';
import { getAdminPasswordStatus, submitPasswordResetRequest } from '../services/boardService';
import {
  getAccountForgotPasswordMode,
  shouldPromptAddPassword,
  validateAccountPasswordChange,
} from '../utils/authLogic';
import { PasswordInput } from './PasswordInput';

interface AccountModalProps {
  session: AccountSession;
  initialFocusSection?: 'profile' | 'password';
  hasUnsavedDraft?: boolean;
  onClose: () => void;
  onUpdateProfile: (data: { name: string; department: string }) => Promise<void>;
  onSetPassword: (newPassword: string) => Promise<void>;
  onChangePassword: (data: { currentPassword: string; newPassword: string }) => Promise<void>;
  onClearDraft?: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  session,
  initialFocusSection = 'profile',
  hasUnsavedDraft = false,
  onClose,
  onUpdateProfile,
  onSetPassword,
  onChangePassword,
  onClearDraft,
  onSignOut,
  onDeleteAccount,
}) => {
  const [name, setName] = useState(session.name);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [showForgotPanel, setShowForgotPanel] = useState(false);
  const [resetNote, setResetNote] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);
  const [resetErrorMsg, setResetErrorMsg] = useState<string | null>(null);
  const [adminResetPw, setAdminResetPw] = useState('');
  const [adminResetConfirm, setAdminResetConfirm] = useState('');

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [adminUsesEnvSecret, setAdminUsesEnvSecret] = useState(false);
  const [adminServerManaged, setAdminServerManaged] = useState(false);
  const [adminServerConfigured, setAdminServerConfigured] = useState(false);
  const [adminStatusChecked, setAdminStatusChecked] = useState(!isPrimaryAdmin(session));
  const passwordSectionRef = useRef<HTMLDivElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const primaryAdmin = isPrimaryAdmin(session);
  const effectiveHasPassword =
    primaryAdmin && adminServerManaged
      ? adminServerConfigured || Boolean(session.hasPassword)
      : Boolean(session.hasPassword);

  const promptAddPassword =
    adminStatusChecked &&
    shouldPromptAddPassword({
      isPrimaryAdmin: primaryAdmin,
      hasPassword: effectiveHasPassword,
      adminUsesServerSecret: adminUsesEnvSecret,
    });

  const forgotPasswordMode = adminStatusChecked
    ? getAccountForgotPasswordMode({
        isPrimaryAdmin: primaryAdmin,
        hasPassword: effectiveHasPassword,
        adminUsesServerSecret: adminServerManaged,
      })
    : 'none';

  useEffect(() => {
    if (!primaryAdmin) {
      setAdminStatusChecked(true);
      return;
    }
    let active = true;
    getAdminPasswordStatus()
      .then((status) => {
        if (active) {
          setAdminServerManaged(status.backend === 'server');
          setAdminUsesEnvSecret(status.backend === 'server' && status.mode === 'env');
          setAdminServerConfigured(status.backend === 'server' && status.configured);
          setAdminStatusChecked(true);
        }
      })
      .catch(() => {
        if (active) {
          setAdminServerManaged(false);
          setAdminUsesEnvSecret(false);
          setAdminServerConfigured(false);
          setAdminStatusChecked(true);
        }
      });
    return () => {
      active = false;
    };
  }, [primaryAdmin]);

  const focusPasswordSection = () => {
    requestAnimationFrame(() => {
      passwordSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      passwordInputRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!adminStatusChecked) return;
    if (
      promptAddPassword ||
      (initialFocusSection === 'password' && !(primaryAdmin && adminUsesEnvSecret))
    ) {
      focusPasswordSection();
    }
  }, [adminStatusChecked, promptAddPassword, initialFocusSection, primaryAdmin, adminUsesEnvSecret]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Name is required.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onUpdateProfile({ name: name.trim(), department: session.department || '' });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const validationErr = validateAccountPasswordChange({
      hasPassword: effectiveHasPassword,
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (validationErr) {
      setPasswordError(validationErr);
      return;
    }

    setSavingPassword(true);
    try {
      if (effectiveHasPassword) {
        await onChangePassword({ currentPassword, newPassword });
        setPasswordSuccess('Password updated.');
      } else {
        await onSetPassword(newPassword);
        setPasswordSuccess('Password set. Your account is now protected.');
      }
      if (primaryAdmin && adminServerManaged) {
        setAdminServerConfigured(true);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowForgotPanel(false);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleTeammateResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetSubmitting(true);
    setResetErrorMsg(null);
    setResetSentMsg(null);
    try {
      const res = await submitPasswordResetRequest({
        email: session.email,
        name: session.name,
        note: resetNote,
      });
      setResetNote('');
      setResetSentMsg(
        res.alreadyPending
          ? `A reset request is already waiting for ${ADMIN_EMAIL}.`
          : `Request sent! Once ${ADMIN_EMAIL} approves it, you can pick a new password on your next sign-in.`
      );
    } catch (err) {
      setResetErrorMsg(err instanceof Error ? err.message : 'Unable to send reset request.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleAdminFirestoreReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetErrorMsg(null);
    setResetSentMsg(null);

    const validationErr = validateAccountPasswordChange({
      hasPassword: false,
      currentPassword: '',
      newPassword: adminResetPw,
      confirmPassword: adminResetConfirm,
    });
    if (validationErr) {
      setResetErrorMsg(validationErr);
      return;
    }

    setResetSubmitting(true);
    try {
      await onSetPassword(adminResetPw);
      setAdminResetPw('');
      setAdminResetConfirm('');
      setPasswordSuccess('Admin password reset. Your new password is active now.');
      setShowForgotPanel(false);
    } catch (err) {
      setResetErrorMsg(err instanceof Error ? err.message : 'Unable to reset admin password.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setErrorMsg(null);
    try {
      await onDeleteAccount();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account.');
      setDeleting(false);
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{
          opacity: 0,
          y: 10,
          scale: 0.98,
          transition: { duration: EA_DURATION.micro, ease: EA_EASE },
        }}
        transition={EA_SPRING.drawer}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">Your Account</h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{session.email}</p>
          </div>
          <button
            type="button"
            aria-label="Close account settings"
            onClick={onClose}
            className="p-2 -mr-1 text-slate-400 hover:text-slate-700 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Immediate prompt whenever an account has no password set yet */}
        {promptAddPassword && (
          <div
            role="status"
            className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2 text-xs text-amber-950 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>No password set yet.</strong> Please add a password below so only you can
                sign in with <span className="font-mono">{session.email}</span>.
              </span>
            </div>
            <button
              type="button"
              onClick={focusPasswordSection}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#0F2942] rounded-md hover:bg-[#163A5F] whitespace-nowrap shrink-0"
            >
              Add Password
            </button>
          </div>
        )}

        <AnimatePresence>
          {errorMsg && (
            <motion.div
              key="account-error"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {errorMsg}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="acct-name" className="block text-xs font-medium text-slate-700 mb-1">
              Display Name
            </label>
            <input
              id="acct-name"
              type="text"
              required
              maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div className="flex items-center justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        {/* Password Section */}
        <div ref={passwordSectionRef} className="pt-5 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0F2942]" />
            <h3 className="text-sm font-semibold text-slate-900">
              {primaryAdmin
                ? 'Admin Password'
                : effectiveHasPassword
                  ? 'Change Password'
                  : 'Set Your Password'}
            </h3>
          </div>

          {!adminStatusChecked ? (
            <p className="text-xs text-slate-500">Checking admin password settings...</p>
          ) : primaryAdmin && adminUsesEnvSecret ? (
            <p className="text-xs text-slate-600 leading-relaxed">
              The primary admin password is managed securely on the server via the{' '}
              <span className="font-mono text-slate-900">ADMIN_PASSWORD</span> environment secret.
            </p>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              {!effectiveHasPassword && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-relaxed">
                  Protect your account so only you can sign in with your email. Use the eye button
                  to check what you type.
                </p>
              )}

              <AnimatePresence>
                {passwordError && (
                  <motion.div
                    key="password-error"
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                    className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {passwordError}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {passwordSuccess && (
                  <motion.div
                    key="password-success"
                    role="status"
                    initial={{ opacity: 0, y: -4, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.99 }}
                    transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                    className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{passwordSuccess}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {effectiveHasPassword && (
                <div>
                  <label
                    htmlFor="acct-current-pw"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Current Password
                  </label>
                  <PasswordInput
                    id="acct-current-pw"
                    inputRef={passwordInputRef}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    placeholder="Enter current password"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="acct-new-pw"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  {effectiveHasPassword ? 'New Password' : 'Password'}
                </label>
                <PasswordInput
                  id="acct-new-pw"
                  inputRef={effectiveHasPassword ? undefined : passwordInputRef}
                  required
                  autoComplete="new-password"
                  minLength={VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                  maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder={`At least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters`}
                />
              </div>

              <div>
                <label
                  htmlFor="acct-confirm-pw"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <PasswordInput
                  id="acct-confirm-pw"
                  required
                  autoComplete="new-password"
                  minLength={VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                  maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter password"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
                >
                  {savingPassword
                    ? 'Saving...'
                    : effectiveHasPassword
                      ? 'Update Password'
                      : 'Set Password'}
                </button>
              </div>
            </form>
          )}

          {/* Forgot Password option placed directly below the password form */}
          {forgotPasswordMode !== 'none' && (
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={showForgotPanel}
                  onClick={() => {
                    setShowForgotPanel((prev) => !prev);
                    setResetErrorMsg(null);
                    setResetSentMsg(null);
                  }}
                  className="text-xs font-semibold text-[#C81E1E] hover:underline"
                >
                  {showForgotPanel ? 'Hide Forgot Password' : 'Forgot password?'}
                </button>
              </div>

              <AnimatePresence mode="wait">
                {showForgotPanel && forgotPasswordMode === 'admin_server_hint' && (
                  <motion.div
                    key="forgot-admin-server"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: EA_EASE }}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed"
                  >
                    To reset the primary admin password on this server, update{' '}
                    <span className="font-mono text-slate-900">ADMIN_PASSWORD</span> in{' '}
                    <strong>Settings → Secrets</strong> (or remove{' '}
                    <span className="font-mono text-slate-900">.runtime/admin-auth.json</span> to run
                    first-time setup again).
                  </motion.div>
                )}

                {showForgotPanel && forgotPasswordMode === 'teammate_request' && (
                  <motion.form
                    key="forgot-teammate"
                    onSubmit={handleTeammateResetRequest}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: EA_EASE }}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                  >
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Send a reset request to <strong>{ADMIN_EMAIL}</strong>. Once approved, you can
                    choose a new password on your next sign-in.
                  </p>

                  {resetErrorMsg && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                    >
                      {resetErrorMsg}
                    </div>
                  )}

                  {resetSentMsg ? (
                    <div
                      role="status"
                      className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{resetSentMsg}</span>
                    </div>
                  ) : (
                    <>
                      <textarea
                        rows={2}
                        maxLength={VALIDATION_LIMITS.MAX_RESET_NOTE_LEN}
                        value={resetNote}
                        onChange={(e) => setResetNote(e.target.value)}
                        placeholder="Optional note for admin (e.g. forgot my password)"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={resetSubmitting}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] disabled:opacity-60"
                        >
                          {resetSubmitting ? 'Sending...' : 'Send Reset Request'}
                        </button>
                      </div>
                    </>
                  )}
                  </motion.form>
                )}

                {showForgotPanel && forgotPasswordMode === 'admin_firestore_reset' && (
                  <motion.form
                    key="forgot-admin-firestore"
                    onSubmit={handleAdminFirestoreReset}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: EA_EASE }}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                  >
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Since you are already signed in as <strong>{ADMIN_EMAIL}</strong>, you can set
                    a new admin password below without entering the old one.
                  </p>

                  {resetErrorMsg && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                    >
                      {resetErrorMsg}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="acct-admin-reset-pw"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      New Admin Password
                    </label>
                    <PasswordInput
                      id="acct-admin-reset-pw"
                      required
                      autoComplete="new-password"
                      minLength={VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                      maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                      value={adminResetPw}
                      onChange={setAdminResetPw}
                      placeholder={`At least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acct-admin-reset-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Confirm New Password
                    </label>
                    <PasswordInput
                      id="acct-admin-reset-confirm"
                      required
                      autoComplete="new-password"
                      minLength={VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                      maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                      value={adminResetConfirm}
                      onChange={setAdminResetConfirm}
                      placeholder="Re-enter new password"
                    />
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    If you are ever locked out while signed out, set{' '}
                    <span className="font-mono text-slate-700">passwordResetUnlocked: true</span> on{' '}
                    <span className="font-mono text-slate-700">accounts/{ADMIN_ACCOUNT_ID}</span> in
                    Firebase Console.
                  </p>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={resetSubmitting}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] disabled:opacity-60"
                    >
                      {resetSubmitting ? 'Resetting...' : 'Reset Admin Password'}
                    </button>
                  </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Unsaved Quick Log Draft */}
        {hasUnsavedDraft && onClearDraft && (
          <div className="pt-5 border-t border-slate-200 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Unsaved Quick Log Draft</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Your unsaved scores are saved on this device until you log or clear them.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearDraft}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Draft</span>
            </button>
          </div>
        )}

        {/* Sign Out Confirmation */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <AnimatePresence mode="wait">
            {!confirmSignOut ? (
              <motion.div
                key="signout-idle"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: EA_EASE }}
                className="flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">Sign Out</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Stay signed in to keep quick access to your points and drafts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    setConfirmSignOut(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="signout-confirm"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: EA_EASE }}
                className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-950 space-y-1">
                    <p className="font-semibold">Sign out of your account?</p>
                    <p className="text-amber-900 leading-relaxed">
                      {hasUnsavedDraft
                        ? 'You have an unsaved Quick Score draft. Signing out hides your quick entry bar until you sign back in (your draft stays saved on this device).'
                        : 'Your saved scores are safe, but you will need your password to sign back in and log new points.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSignOut(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2942] rounded-md hover:bg-[#163A5F]"
                  >
                    Stay Signed In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100"
                  >
                    Sign Out Anyway
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Delete Account */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <AnimatePresence mode="wait">
            {!confirmDelete ? (
              <motion.div
                key="delete-idle"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: EA_EASE }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">Delete Account</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Removes your profile, teammate record, and all your scores.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSignOut(false);
                    setConfirmDelete(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Account</span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="delete-confirm"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: EA_EASE }}
                className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-red-900 space-y-1">
                    <p className="font-semibold">Permanently delete everything?</p>
                    <p className="text-red-800 leading-relaxed">
                      This will permanently delete your account, remove your name from the leaderboard,
                      and erase all scores recorded for you or submitted by you.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="px-3 py-2 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60"
                  >
                    {deleting ? 'Deleting all data...' : 'Yes, Delete Everything'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
};
