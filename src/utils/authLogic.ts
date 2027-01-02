import { ADMIN_EMAIL, VALIDATION_LIMITS } from '../types';

export type LoginStepDecision =
  | 'admin_signin'
  | 'admin_setup'
  | 'signin'
  | 'legacy_signin'
  | 'reset_unlocked'
  | 'signup';

export type AccountForgotPasswordMode =
  | 'none'
  | 'teammate_request'
  | 'admin_server_hint'
  | 'admin_firestore_reset';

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

export function getEmailTypoSuggestion(rawEmail: string): string | null {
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

export const ALLOWED_EMAIL_DOMAINS = ['rkhrm.com', 'rkhrm.in'] as const;

export const ALLOWED_EMAIL_ERROR =
  'Only @rkhrm.com and @rkhrm.in email addresses can create an account.';

export function isAllowedCompanyEmail(rawEmail: string): boolean {
  const clean = rawEmail.trim().toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return false;
  const atIdx = clean.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === clean.length - 1) return false;
  const domain = clean.slice(atIdx + 1);
  return (ALLOWED_EMAIL_DOMAINS as readonly string[]).includes(domain);
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function validatePasswordInput(password: string): string {
  if (password.length < VALIDATION_LIMITS.MIN_PASSWORD_LEN) {
    throw new Error(`Password must be at least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters.`);
  }
  if (password.length > VALIDATION_LIMITS.MAX_PASSWORD_LEN) {
    throw new Error(`Password must be ${VALIDATION_LIMITS.MAX_PASSWORD_LEN} characters or fewer.`);
  }
  return password;
}

export async function hashPasswordWithSalt(
  password: string,
  existingSalt?: string
): Promise<{ salt: string; hash: string }> {
  const salt =
    existingSalt && /^[a-f0-9]{32}$/i.test(existingSalt)
      ? existingSalt.toLowerCase()
      : generateSaltHex();

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoder = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: hexToBytes(salt) as unknown as BufferSource,
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return { salt, hash: bytesToHex(new Uint8Array(derived)) };
  }

  throw new Error('Secure password hashing is unavailable in this browser.');
}

export async function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  const { hash } = await hashPasswordWithSalt(password, salt);
  return constantTimeEqualHex(hash.toLowerCase(), expectedHash.toLowerCase());
}

export function determineLoginStep(params: {
  isAdminEmail: boolean;
  exists: boolean;
  hasPassword: boolean;
  passwordResetUnlocked: boolean;
  adminBackend: 'server' | 'firestore';
  adminServerConfigured: boolean;
}): LoginStepDecision {
  if (params.isAdminEmail) {
    if (params.adminBackend === 'server') {
      return params.adminServerConfigured ? 'admin_signin' : 'admin_setup';
    }
    if (params.passwordResetUnlocked) return 'reset_unlocked';
    return params.hasPassword ? 'admin_signin' : 'admin_setup';
  }
  if (!params.exists) return 'signup';
  if (params.passwordResetUnlocked) return 'reset_unlocked';
  if (params.hasPassword) return 'signin';
  return 'legacy_signin';
}

export function shouldPromptAddPassword(params: {
  isPrimaryAdmin: boolean;
  hasPassword: boolean;
  adminUsesServerSecret: boolean;
}): boolean {
  if (params.isPrimaryAdmin && params.adminUsesServerSecret) return false;
  return !params.hasPassword;
}

export function validateAccountPasswordChange(params: {
  hasPassword: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): string | null {
  if (params.hasPassword && !params.currentPassword) {
    return 'Please enter your current password.';
  }
  if (params.newPassword.length < VALIDATION_LIMITS.MIN_PASSWORD_LEN) {
    return `Password must be at least ${VALIDATION_LIMITS.MIN_PASSWORD_LEN} characters.`;
  }
  if (params.newPassword.length > VALIDATION_LIMITS.MAX_PASSWORD_LEN) {
    return `Password must be ${VALIDATION_LIMITS.MAX_PASSWORD_LEN} characters or fewer.`;
  }
  if (params.newPassword !== params.confirmPassword) {
    return 'New passwords do not match.';
  }
  return null;
}

export function getAccountForgotPasswordMode(params: {
  isPrimaryAdmin: boolean;
  hasPassword: boolean;
  adminUsesServerSecret: boolean;
}): AccountForgotPasswordMode {
  if (params.isPrimaryAdmin) {
    if (params.adminUsesServerSecret) return 'admin_server_hint';
    return params.hasPassword ? 'admin_firestore_reset' : 'none';
  }
  return params.hasPassword ? 'teammate_request' : 'none';
}
