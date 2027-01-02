import test from 'node:test';
import assert from 'node:assert/strict';
import {
  constantTimeEqualHex,
  determineLoginStep,
  getAccountForgotPasswordMode,
  getEmailTypoSuggestion,
  hashPasswordWithSalt,
  isAllowedCompanyEmail,
  shouldPromptAddPassword,
  validateAccountPasswordChange,
  validatePasswordInput,
  verifyPasswordHash,
} from '../src/utils/authLogic';

test('validatePasswordInput enforces length bounds', () => {
  assert.throws(() => validatePasswordInput('12345'), /at least 6 characters/);
  assert.throws(() => validatePasswordInput('a'.repeat(129)), /128 characters or fewer/);
  assert.equal(validatePasswordInput('123456'), '123456');
  assert.equal(validatePasswordInput('a'.repeat(128)).length, 128);
});

test('getEmailTypoSuggestion catches rkhrm.com typos and ignores valid domains', () => {
  assert.equal(getEmailTypoSuggestion('priya@rkrhm.com'), 'priya@rkhrm.com');
  assert.equal(getEmailTypoSuggestion('hello@rkhrm.in'), 'hello@rkhrm.com');
  assert.equal(getEmailTypoSuggestion('priya@rkhrm.com'), null);
  assert.equal(getEmailTypoSuggestion('priya@gmail.com'), null);
  assert.equal(getEmailTypoSuggestion('priya@rkhrm.in'), null);
});

test('isAllowedCompanyEmail permits only @rkhrm.com and @rkhrm.in addresses', () => {
  assert.equal(isAllowedCompanyEmail('priya@rkhrm.com'), true);
  assert.equal(isAllowedCompanyEmail('admin@rkhrm.in'), true);
  assert.equal(isAllowedCompanyEmail('  Teammate@RKHRM.COM  '), true);
  assert.equal(isAllowedCompanyEmail('Teammate@Rkhrm.In'), true);

  assert.equal(isAllowedCompanyEmail('user@gmail.com'), false);
  assert.equal(isAllowedCompanyEmail('user@yahoo.com'), false);
  assert.equal(isAllowedCompanyEmail('user@evilrkhrm.com'), false);
  assert.equal(isAllowedCompanyEmail('user@rkhrm.com.evil.com'), false);
  assert.equal(isAllowedCompanyEmail('user@rkhrm.co'), false);
  assert.equal(isAllowedCompanyEmail('user@sub.rkhrm.com'), false);
  assert.equal(isAllowedCompanyEmail(''), false);
  assert.equal(isAllowedCompanyEmail('@rkhrm.com'), false);
  assert.equal(isAllowedCompanyEmail('rkhrm.com'), false);
});

test('hashPasswordWithSalt and verifyPasswordHash verify salted PBKDF2 hashes safely', async () => {
  const first = await hashPasswordWithSalt('TeamPass#2027');
  const second = await hashPasswordWithSalt('TeamPass#2027');

  assert.match(first.salt, /^[a-f0-9]{32}$/);
  assert.match(first.hash, /^[a-f0-9]{64}$/);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);

  assert.equal(await verifyPasswordHash('TeamPass#2027', first.salt, first.hash), true);
  assert.equal(await verifyPasswordHash('WrongPass#2027', first.salt, first.hash), false);
  assert.equal(constantTimeEqualHex(first.hash, first.hash.slice(0, -1)), false);
});

test('determineLoginStep handles all admin and teammate login flows', () => {
  // Admin on Node/Express server backend
  assert.equal(
    determineLoginStep({
      isAdminEmail: true,
      exists: true,
      hasPassword: false,
      passwordResetUnlocked: false,
      adminBackend: 'server',
      adminServerConfigured: true,
    }),
    'admin_signin'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: true,
      exists: true,
      hasPassword: true,
      passwordResetUnlocked: false,
      adminBackend: 'server',
      adminServerConfigured: false,
    }),
    'admin_setup'
  );

  // Admin on GitHub Pages / Firestore fallback
  assert.equal(
    determineLoginStep({
      isAdminEmail: true,
      exists: true,
      hasPassword: true,
      passwordResetUnlocked: true,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'reset_unlocked'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: true,
      exists: true,
      hasPassword: true,
      passwordResetUnlocked: false,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'admin_signin'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: true,
      exists: false,
      hasPassword: false,
      passwordResetUnlocked: false,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'admin_setup'
  );

  // Teammates
  assert.equal(
    determineLoginStep({
      isAdminEmail: false,
      exists: false,
      hasPassword: false,
      passwordResetUnlocked: false,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'signup'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: false,
      exists: true,
      hasPassword: true,
      passwordResetUnlocked: true,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'reset_unlocked'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: false,
      exists: true,
      hasPassword: true,
      passwordResetUnlocked: false,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'signin'
  );
  assert.equal(
    determineLoginStep({
      isAdminEmail: false,
      exists: true,
      hasPassword: false,
      passwordResetUnlocked: false,
      adminBackend: 'firestore',
      adminServerConfigured: false,
    }),
    'legacy_signin'
  );
});

test('shouldPromptAddPassword prompts immediately whenever an account lacks a password', () => {
  assert.equal(
    shouldPromptAddPassword({ isPrimaryAdmin: false, hasPassword: false, adminUsesServerSecret: false }),
    true
  );
  assert.equal(
    shouldPromptAddPassword({ isPrimaryAdmin: false, hasPassword: true, adminUsesServerSecret: false }),
    false
  );
  assert.equal(
    shouldPromptAddPassword({ isPrimaryAdmin: true, hasPassword: false, adminUsesServerSecret: false }),
    true
  );
  assert.equal(
    shouldPromptAddPassword({ isPrimaryAdmin: true, hasPassword: false, adminUsesServerSecret: true }),
    false
  );
  assert.equal(
    shouldPromptAddPassword({ isPrimaryAdmin: true, hasPassword: true, adminUsesServerSecret: false }),
    false
  );
});

test('validateAccountPasswordChange enforces current password, length, and match', () => {
  assert.equal(
    validateAccountPasswordChange({
      hasPassword: true,
      currentPassword: '',
      newPassword: 'newpassword',
      confirmPassword: 'newpassword',
    }),
    'Please enter your current password.'
  );
  assert.equal(
    validateAccountPasswordChange({
      hasPassword: false,
      currentPassword: '',
      newPassword: '123',
      confirmPassword: '123',
    }),
    'Password must be at least 6 characters.'
  );
  assert.equal(
    validateAccountPasswordChange({
      hasPassword: false,
      currentPassword: '',
      newPassword: 'password1',
      confirmPassword: 'password2',
    }),
    'New passwords do not match.'
  );
  assert.equal(
    validateAccountPasswordChange({
      hasPassword: false,
      currentPassword: '',
      newPassword: 'password1',
      confirmPassword: 'password1',
    }),
    null
  );
  assert.equal(
    validateAccountPasswordChange({
      hasPassword: true,
      currentPassword: 'oldpassword',
      newPassword: 'newpassword',
      confirmPassword: 'newpassword',
    }),
    null
  );
});

test('getAccountForgotPasswordMode returns the right recovery flow below Update Password', () => {
  assert.equal(
    getAccountForgotPasswordMode({ isPrimaryAdmin: false, hasPassword: true, adminUsesServerSecret: false }),
    'teammate_request'
  );
  assert.equal(
    getAccountForgotPasswordMode({ isPrimaryAdmin: false, hasPassword: false, adminUsesServerSecret: false }),
    'none'
  );
  assert.equal(
    getAccountForgotPasswordMode({ isPrimaryAdmin: true, hasPassword: true, adminUsesServerSecret: true }),
    'admin_server_hint'
  );
  assert.equal(
    getAccountForgotPasswordMode({ isPrimaryAdmin: true, hasPassword: true, adminUsesServerSecret: false }),
    'admin_firestore_reset'
  );
  assert.equal(
    getAccountForgotPasswordMode({ isPrimaryAdmin: true, hasPassword: false, adminUsesServerSecret: false }),
    'none'
  );
});
