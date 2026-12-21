import React, { useState } from 'react';
import { AlertTriangle, LogOut, Trash2, X } from 'lucide-react';
import { AccountSession, VALIDATION_LIMITS } from '../types';

interface AccountModalProps {
  session: AccountSession;
  onClose: () => void;
  onUpdateProfile: (data: { name: string; department: string }) => Promise<void>;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  session,
  onClose,
  onUpdateProfile,
  onSignOut,
  onDeleteAccount,
}) => {
  const [name, setName] = useState(session.name);
  const [department, setDepartment] = useState(session.department);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Name is required.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onUpdateProfile({ name: name.trim(), department: department.trim() });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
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
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 rk-backdrop-in"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl rk-modal-in">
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

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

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

          <div>
            <label htmlFor="acct-dept" className="block text-xs font-medium text-slate-700 mb-1">
              Desk or Role
            </label>
            <input
              id="acct-dept"
              type="text"
              maxLength={VALIDATION_LIMITS.MAX_DEPARTMENT_LEN}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <div className="pt-5 border-t border-slate-200 space-y-3">
          {!confirmDelete ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">Delete Account</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Removes your profile, teammate record, and all your scores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-3">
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
