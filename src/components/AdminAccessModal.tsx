import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ShieldCheck, ShieldOff, X } from 'lucide-react';
import {
  ADMIN_PERMISSION_OPTIONS,
  AdminPermissionKey,
  AdminPermissions,
  countGrantedPermissions,
  DEFAULT_ADMIN_PERMISSIONS,
  EMPTY_ADMIN_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
} from '../utils/adminPermissions';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';

export interface AdminAccessModalTarget {
  name: string;
  subtitle: string;
  isCurrentlyAdmin: boolean;
  isLegacyFullAccess: boolean;
  initialPermissions: AdminPermissions;
}

interface AdminAccessModalProps {
  target: AdminAccessModalTarget | null;
  onClose: () => void;
  onSave: (permissions: AdminPermissions) => Promise<void>;
  onRevoke?: () => Promise<void>;
}

export const AdminAccessModal: React.FC<AdminAccessModalProps> = ({
  target,
  onClose,
  onSave,
  onRevoke,
}) => {
  const [draft, setDraft] = useState<AdminPermissions>(DEFAULT_ADMIN_PERMISSIONS);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setDraft({ ...target.initialPermissions });
    setErrorMsg(null);
    setSaving(false);
    setRevoking(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !revoking) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, saving, revoking, onClose]);

  const busy = saving || revoking;
  const grantedCount = countGrantedPermissions(draft);

  const toggleKey = (key: AdminPermissionKey) => {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
    setErrorMsg(null);
  };

  const handleSave = async () => {
    if (!target || busy) return;
    if (grantedCount === 0) {
      setErrorMsg(
        target.isCurrentlyAdmin
          ? 'Check at least one capability, or click Remove Admin below.'
          : 'Check at least one capability to grant admin access.'
      );
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(draft);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save admin permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!target || !onRevoke || busy) return;
    setRevoking(true);
    setErrorMsg(null);
    try {
      await onRevoke();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove admin access.');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          key="admin-access-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
          onClick={() => {
            if (!busy) onClose();
          }}
          className="fixed inset-0 z-50 bg-[#0F2942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <motion.div
            key="admin-access-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-access-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={EA_SPRING.pop}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#0F2942] text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4.5 h-4.5 text-emerald-300 shrink-0" />
                  <h2 id="admin-access-title" className="text-base font-bold truncate">
                    {target.isCurrentlyAdmin ? 'Edit Admin Access' : 'Make Admin · Choose Access'}
                  </h2>
                </div>
                <p className="text-xs text-slate-300 mt-1 truncate">
                  {target.name} · {target.subtitle}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close admin access dialog"
                disabled={busy}
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {target.isLegacyFullAccess && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                  This admin currently has <strong>legacy full access</strong>. Saving will lock in the exact checkboxes below.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Permissions · <span className="tabular-nums text-[#0F2942]">{grantedCount} of 6 selected</span>
                </span>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setDraft({ ...DEFAULT_ADMIN_PERMISSIONS });
                      setErrorMsg(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-[#0F2942] rounded-md transition-colors disabled:opacity-50"
                  >
                    Daily Tools
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setDraft({ ...FULL_ADMIN_PERMISSIONS });
                      setErrorMsg(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-[#0F2942] rounded-md transition-colors disabled:opacity-50"
                  >
                    Full Access
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setDraft({ ...EMPTY_ADMIN_PERMISSIONS });
                      setErrorMsg(null);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-[#C81E1E] rounded-md transition-colors disabled:opacity-50"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {ADMIN_PERMISSION_OPTIONS.map((opt) => {
                  const checked = draft[opt.key];
                  return (
                    <label
                      key={opt.key}
                      className={`flex items-start gap-3 px-3.5 py-3 min-h-[52px] cursor-pointer transition-colors ${
                        checked ? 'bg-[#eef3f8]/55 hover:bg-[#eef3f8]' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span className="relative flex items-center justify-center mt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy}
                          onChange={() => toggleKey(opt.key)}
                          className="sr-only peer"
                        />
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0F2942] peer-focus-visible:ring-offset-1 ${
                            checked
                              ? 'bg-[#0F2942] border-[#0F2942] text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">
                          {opt.label}
                        </span>
                        <span className="block text-xs text-slate-500 mt-0.5 leading-snug">
                          {opt.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs text-red-800 bg-[#fef2f2] border border-red-200 rounded-xl px-3.5 py-2.5"
                >
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-[#f9fafc] border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                {target.isCurrentlyAdmin && onRevoke && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRevoke}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C81E1E] bg-[#fef2f2] border border-red-200 hover:bg-red-100 rounded-xl transition-colors disabled:opacity-60"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>{revoking ? 'Removing...' : 'Remove Admin'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSave}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#163a5f] rounded-xl transition-colors disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Access'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
