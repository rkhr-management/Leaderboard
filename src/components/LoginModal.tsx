import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, VALIDATION_LIMITS } from '../types';
import {
  AccountAuthLookup,
  getAdminPasswordStatus,
  LoginAuthMode,
  lookupAccountAuthState,
  submitPasswordResetRequest,
} from '../services/boardService';
import { PasswordInput } from './PasswordInput';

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

  if (
    commonTypos.has(domain) ||
    (domain.includes('.') && levenshtein(domain, 'rkhrm.com') <= 2 && domain !== 'rkhrm.in')
  ) {
    return `${local}@rkhrm.com`;
  }
  if (local === 'hello' && domain === 'rkhrm.in') {
    return ADMIN_EMAIL;
  }
  return null;
}

type ModalStep =
  | 'email'
  | 'admin_signin'
  | 'admin_setup'
  | 'signin'
  | 'legacy_signin'
  | 'reset_unlocked'
  | 'signup'
  | 'forgot_request'
  | 'forgot_sent';

interface LoginModalProps {
  promptReason?: string;
  onClose: () => void;
  onLogin: (data: {
    name: string;
    email: string;
    department: string;
    password: string;
    mode: LoginAuthMode;
  }) => Promise<void>;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  promptReason,
  onClose,
  onLogin,
}) => {
  const [step, setStep] = useState<ModalStep>('email');
  const [lookup, setLookup] = useState<AccountAuthLookup | null>(null);

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetAlreadyPending, setResetAlreadyPending] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const typoSuggestion = useMemo(() => getEmailTypoSuggestion(email), [email]);

  const resetToEmail = () => {
    setStep('email');
    setPassword('');
    setConfirmPassword('');
    setResetNote('');
    setErrorMsg(null);
  };

  const handleEmailContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');

    try {
      const info = await lookupAccountAuthState(cleanEmail);
      setLookup(info);
      setEmail(info.email);
      setName(info.name);
      setDepartment(info.department);

      if (info.isAdminEmail) {
        const status = await getAdminPasswordStatus();
        if (status.backend === 'server') {
          setStep(status.configured ? 'admin_signin' : 'admin_setup');
        } else {
          setStep(info.hasPassword ? 'admin_signin' : 'admin_setup');
        }
      } else if (!info.exists) {
        setStep('signup');
      } else if (info.passwordResetUnlocked) {
        setStep('reset_unlocked');
      } else if (info.hasPassword) {
        setStep('signin');
      } else {
        setStep('legacy_signin');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check your email right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookup) return;
    setErrorMsg(null);

    if (step === 'signup' || step === 'reset_unlocked' || step === 'admin_setup') {
      if (password.length < VALIDATION_LIMITS.MIN_PASSWORD_LEN) {
        setErrorMsg(`Password must be at least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters.`);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    if (step === 'legacy_signin' && password) {
      if (password.length < VALIDATION_LIMITS.MIN_PASSWORD_LEN) {
        setErrorMsg(`Password must be at least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters.`);
        return;
      }
    }

    if (step === 'signup' && !name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    if ((step === 'signin' || step === 'admin_signin') && !password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    const modeMap: Partial<Record<ModalStep, LoginAuthMode>> = {
      admin_signin: 'admin_signin',
      admin_setup: 'admin_setup',
      signin: 'signin',
      legacy_signin: 'signin',
      reset_unlocked: 'reset_unlocked',
      signup: 'signup',
    };
    const mode = modeMap[step];
    if (!mode) return;

    setSubmitting(true);
    try {
      await onLogin({
        name: name.trim() || lookup.name,
        email: lookup.email,
        department: department.trim(),
        password,
        mode,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookup) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await submitPasswordResetRequest({
        email: lookup.email,
        name: lookup.name,
        note: resetNote,
      });
      setResetAlreadyPending(result.alreadyPending);
      setStep('forgot_sent');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  const headingByStep: Record<ModalStep, { title: string; subtitle: string }> = {
    email: {
      title: 'Sign In',
      subtitle:
        promptReason || 'Enter your work email to sign in, create an account, or continue.',
    },
    admin_signin: {
      title: 'Admin Sign In',
      subtitle: `Enter the admin password for ${ADMIN_EMAIL}.`,
    },
    admin_setup: {
      title: 'Set Up Admin Password',
      subtitle: `First-time setup for ${ADMIN_EMAIL}. Choose a password to protect admin access.`,
    },
    signin: {
      title: `Welcome back, ${lookup?.name || ''}`.trim(),
      subtitle: 'Enter your password to continue to the scoreboard.',
    },
    legacy_signin: {
      title: `Welcome back, ${lookup?.name || ''}`.trim(),
      subtitle: 'Your account has no password yet. Add one now or continue and set it later.',
    },
    reset_unlocked: {
      title: 'Choose a New Password',
      subtitle: `${ADMIN_EMAIL} unlocked your account. Set a new password to sign in.`,
    },
    signup: {
      title: 'Create Your Account',
      subtitle: 'Set up your profile and password to track your scores securely.',
    },
    forgot_request: {
      title: 'Request Password Reset',
      subtitle: `${ADMIN_EMAIL} will review and unlock your account so you can pick a new password.`,
    },
    forgot_sent: {
      title: resetAlreadyPending ? 'Request Already Pending' : 'Reset Request Sent',
      subtitle: resetAlreadyPending
        ? `An unlock request for ${lookup?.email || 'your account'} is already waiting for ${ADMIN_EMAIL}.`
        : `Ask ${ADMIN_EMAIL} to approve it in Rules & Team → Teammates & Boards.`,
    },
  };

  const currentHeading = headingByStep[step];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 rk-backdrop-in"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl rk-modal-in">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {step === 'admin_signin' || step === 'admin_setup' ? (
                <ShieldCheck className="w-4 h-4 text-[#0F2942] shrink-0" />
              ) : step === 'reset_unlocked' || step === 'forgot_request' ? (
                <KeyRound className="w-4 h-4 text-[#C81E1E] shrink-0" />
              ) : step === 'signin' ? (
                <Lock className="w-4 h-4 text-[#0F2942] shrink-0" />
              ) : null}
              <h2 className="text-lg font-semibold text-slate-900 truncate">
                {currentHeading.title}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{currentHeading.subtitle}</p>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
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

        {step === 'email' && (
          <form onSubmit={handleEmailContinue} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Address <span className="text-red-600">*</span>
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoFocus
                autoComplete="email"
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
                <span>{submitting ? 'Checking...' : 'Continue'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {(step === 'admin_signin' ||
          step === 'admin_setup' ||
          step === 'signin' ||
          step === 'legacy_signin' ||
          step === 'reset_unlocked' ||
          step === 'signup') && (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="font-mono text-slate-700 truncate">{lookup?.email}</span>
              <button
                type="button"
                onClick={resetToEmail}
                className="text-[#0F2942] font-semibold hover:underline shrink-0"
              >
                Change
              </button>
            </div>

            {step === 'signup' && (
              <>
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
                  <label htmlFor="login-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Desk or Role <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="login-dept"
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_DEPARTMENT_LEN}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Executive Search, GCC Hiring"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  {step === 'signup' || step === 'reset_unlocked' || step === 'admin_setup'
                    ? 'New Password'
                    : step === 'legacy_signin'
                      ? 'Create Password (optional now)'
                      : 'Password'}{' '}
                  {step !== 'legacy_signin' && <span className="text-red-600">*</span>}
                </label>
                {step === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep('forgot_request');
                    }}
                    className="text-xs font-semibold text-[#C81E1E] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <PasswordInput
                id="login-password"
                required={step !== 'legacy_signin'}
                autoFocus={step !== 'signup'}
                autoComplete={
                  step === 'signin' || step === 'admin_signin' ? 'current-password' : 'new-password'
                }
                minLength={step === 'signin' || step === 'admin_signin' ? 1 : VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                value={password}
                onChange={setPassword}
                placeholder={
                  step === 'signin' || step === 'admin_signin'
                    ? 'Enter your password'
                    : `At least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters`
                }
              />
            </div>

            {(step === 'signup' || step === 'reset_unlocked' || step === 'admin_setup') && (
              <div>
                <label
                  htmlFor="login-confirm-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Confirm Password <span className="text-red-600">*</span>
                </label>
                <PasswordInput
                  id="login-confirm-password"
                  required
                  autoComplete="new-password"
                  minLength={VALIDATION_LIMITS.MIN_PASSWORD_LEN}
                  maxLength={VALIDATION_LIMITS.MAX_PASSWORD_LEN}
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter your password"
                />
              </div>
            )}

            <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <button
                type="button"
                onClick={resetToEmail}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
              >
                <span>
                  {submitting
                    ? 'Please wait...'
                    : step === 'signup'
                      ? 'Create Account'
                      : step === 'reset_unlocked' || step === 'admin_setup'
                        ? 'Save Password & Sign In'
                        : 'Sign In'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {step === 'forgot_request' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              Account: <span className="font-semibold text-slate-900">{lookup?.name}</span>{' '}
              <span className="text-slate-500">({lookup?.email})</span>
            </div>

            <div>
              <label htmlFor="reset-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                Optional Note for Admin
              </label>
              <textarea
                id="reset-note"
                rows={2}
                maxLength={VALIDATION_LIMITS.MAX_RESET_NOTE_LEN}
                value={resetNote}
                onChange={(e) => setResetNote(e.target.value)}
                placeholder="e.g. Forgot password after switching laptops"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>

            <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('signin');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Sending...' : 'Send Reset Request'}
              </button>
            </div>
          </form>
        )}

        {step === 'forgot_sent' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Once <strong>{ADMIN_EMAIL}</strong> approves your request, return here and enter{' '}
                <strong className="font-mono">{lookup?.email}</strong> to choose a brand-new
                password.
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
