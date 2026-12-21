import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { VALIDATION_LIMITS } from '../types';

function levenshtein(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function getEmailTypoSuggestion(rawEmail: string): string | null {
  const clean = rawEmail.trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0 || atIdx === clean.length - 1) return null;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  if (domain === 'rkhrm.com') return null;

  const commonTypos = new Set([
    'rkrhm.com',
    'rkhmr.com',
    'rkhrn.com',
    'rhkrm.com',
    'rkhrm.co',
    'rkhrm.con',
    'rkhrm.om',
    'rkhrm.cm',
  ]);

  if (commonTypos.has(domain) || (domain.includes('.') && levenshtein(domain, 'rkhrm.com') <= 2 && domain !== 'rkhrm.in')) {
    return `${local}@rkhrm.com`;
  }
  if (local === 'hello' && domain === 'rkhrm.in') {
    return 'hello@rkhrm.com';
  }
  return null;
}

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

  const typoSuggestion = useMemo(() => getEmailTypoSuggestion(email), [email]);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 rk-backdrop-in"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl rk-modal-in"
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
            {typoSuggestion && (
              <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span className="inline-flex items-start gap-1.5 leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Did you mean <strong className="font-mono">{typoSuggestion}</strong>? A typo
                    creates a separate account.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setEmail(typoSuggestion)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-[#0F2942] bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap"
                >
                  Use {typoSuggestion}
                </button>
              </div>
            )}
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
