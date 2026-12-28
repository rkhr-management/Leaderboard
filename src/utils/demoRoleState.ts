import { getRoleLabel, type AppTabId, type DemoRole } from './navConfig';

export const DEMO_ROLE_STORAGE_KEY = 'pointledger_demo_role_v1';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function isDemoRole(value: unknown): value is DemoRole {
  return value === 'admin' || value === 'recruiter' || value === 'viewer';
}

export function readStoredDemoRole(storage: StorageLike | null = getDefaultStorage()): DemoRole | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(DEMO_ROLE_STORAGE_KEY);
    return isDemoRole(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredDemoRole(
  role: DemoRole,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(DEMO_ROLE_STORAGE_KEY, role);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function resolveInitialDemoRole(storage: StorageLike | null = getDefaultStorage()): DemoRole {
  return readStoredDemoRole(storage) ?? 'admin';
}

export function resolveTabAfterRoleSwitch(currentTab: AppTabId, nextRole: DemoRole): AppTabId {
  if (currentTab === 'insights' && nextRole !== 'admin') {
    return 'leaderboard';
  }
  return currentTab;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getDemoRoleSubtitle(role: DemoRole): string {
  return `Demo · ${getRoleLabel(role)}`;
}
