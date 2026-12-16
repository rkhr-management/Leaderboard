import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { VALIDATION_LIMITS } from '../types';

interface LoginModalProps {
  promptReason?: string;
  onClose: () => void;
  onLogin: (data: { name: string; email: string; department: string }) => Promise<void>;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  promptReason,
  onClose,
  onLogin,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onLogin({
        name: cleanName,
        email: cleanEmail,
        department: department.trim(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Sign In with Name &amp; Email</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {promptReason ||
                'Enter your name and email to log scores, add teammates, and join the board.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            className="p-2 -mr-1 text-slate-400 hover:text-slate-700 rounded-lg"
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

        <div className="space-y-4">
          <div>
            <label htmlFor="login-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="login-name"
              type="text"
              required
              autoFocus
              maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="login-email"
              type="email"
              required
              maxLength={VALIDATION_LIMITS.MAX_EMAIL_LEN}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. priya@rkhrm.com"
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div>
            <label htmlFor="login-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
              Desk or Role <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="login-dept"
              type="text"
              maxLength={VALIDATION_LIMITS.MAX_DEPARTMENT_LEN}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Executive Search, GCC Hiring, Talent Ops"
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>
        </div>

        <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
          >
            <span>{submitting ? 'Signing in...' : 'Continue'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
};
