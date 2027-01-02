export type AppTabId =
  | 'leaderboard'
  | 'sheet'
  | 'badges'
  | 'guide'
  | 'insights'
  | 'activity'
  | 'manage';

export type NavGroupId = 'core' | 'operations' | 'system';

export type NavIconKey =
  | 'trophy'
  | 'activity'
  | 'award'
  | 'table'
  | 'bar-chart'
  | 'book-open'
  | 'sliders';

export type NavBadgeKey = 'alerts' | 'resets';

export type DemoRole = 'admin' | 'recruiter' | 'viewer';

export interface NavItemConfig {
  id: AppTabId;
  label: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  icon: NavIconKey;
  group: NavGroupId;
  adminOnly?: boolean;
  badgeKey?: NavBadgeKey;
}

export interface NavGroupConfig {
  id: NavGroupId;
  label: string;
  itemIds: AppTabId[];
}

export interface ResolvedNavGroup {
  id: NavGroupId;
  label: string;
  items: NavItemConfig[];
}

export interface DemoRoleOption {
  role: DemoRole;
  label: string;
  description: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'leaderboard',
    label: 'Leaderboard',
    shortLabel: 'Board',
    title: 'Leaderboard',
    subtitle: 'Live team standings, podium & daily pulse',
    icon: 'trophy',
    group: 'core',
  },
  {
    id: 'activity',
    label: 'Activity',
    shortLabel: 'Feed',
    title: 'Activity Feed',
    subtitle: 'Chronological stream of scored milestones',
    icon: 'activity',
    group: 'core',
  },
  {
    id: 'badges',
    label: 'Badges',
    shortLabel: 'Badges',
    title: 'Badges & Trophies',
    subtitle: 'Milestones, streaks & monthly hall of fame',
    icon: 'award',
    group: 'core',
  },
  {
    id: 'sheet',
    label: 'Carry Forward',
    shortLabel: 'Sheet',
    title: 'Carry Forward Sheet',
    subtitle: 'Monthly pacing, targets, holidays & alerts',
    icon: 'table',
    group: 'operations',
    badgeKey: 'alerts',
  },
  {
    id: 'insights',
    label: 'Insights',
    shortLabel: 'Insights',
    title: 'Admin Insights',
    subtitle: 'Executive analytics, velocity & team trends',
    icon: 'bar-chart',
    group: 'operations',
    adminOnly: true,
  },
  {
    id: 'guide',
    label: 'How to Use',
    shortLabel: 'Guide',
    title: 'How to Use',
    subtitle: 'Scoring playbook, tips & workflow guide',
    icon: 'book-open',
    group: 'system',
  },
  {
    id: 'manage',
    label: 'Rules & Team',
    shortLabel: 'Manage',
    title: 'Rules & Team',
    subtitle: 'Metrics, multipliers, roster & resets',
    icon: 'sliders',
    group: 'system',
    badgeKey: 'resets',
  },
];

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'core',
    label: 'Core',
    itemIds: ['leaderboard', 'activity', 'badges'],
  },
  {
    id: 'operations',
    label: 'Operations',
    itemIds: ['sheet', 'insights'],
  },
  {
    id: 'system',
    label: 'System',
    itemIds: ['guide', 'manage'],
  },
];

const NAV_ITEM_MAP = new Map<AppTabId, NavItemConfig>(
  NAV_ITEMS.map((item) => [item.id, item])
);

const MOBILE_PRIMARY_IDS: Record<'admin' | 'member', AppTabId[]> = {
  admin: ['leaderboard', 'sheet', 'insights', 'manage'],
  member: ['leaderboard', 'sheet', 'badges', 'manage'],
};

export const DEMO_ROLE_OPTIONS: DemoRoleOption[] = [
  {
    role: 'admin',
    label: 'Admin',
    description: 'Full access to Insights, Rules & resets',
  },
  {
    role: 'recruiter',
    label: 'Recruiter',
    description: 'Log scores, view badges & carry forward',
  },
  {
    role: 'viewer',
    label: 'Viewer',
    description: 'Read-only preview of team standings',
  },
];

export function getTabMeta(tabId: AppTabId): NavItemConfig {
  return NAV_ITEM_MAP.get(tabId) ?? NAV_ITEMS[0];
}

export function getNavGroups(isAdmin: boolean): ResolvedNavGroup[] {
  return NAV_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    items: group.itemIds
      .map((id) => NAV_ITEM_MAP.get(id))
      .filter((item): item is NavItemConfig => Boolean(item))
      .filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0);
}

export function getMobileNavItems(isAdmin: boolean): {
  primary: NavItemConfig[];
  more: NavItemConfig[];
} {
  const accessible = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const primaryIds = isAdmin ? MOBILE_PRIMARY_IDS.admin : MOBILE_PRIMARY_IDS.member;
  const primarySet = new Set<AppTabId>(primaryIds);

  const primary = primaryIds
    .map((id) => NAV_ITEM_MAP.get(id))
    .filter((item): item is NavItemConfig => Boolean(item))
    .filter((item) => !item.adminOnly || isAdmin);

  const more = accessible.filter((item) => !primarySet.has(item.id));

  return { primary, more };
}

export const TAB_URL_SLUGS: Record<AppTabId, string> = {
  leaderboard: '',
  activity: 'activity',
  badges: 'badges',
  sheet: 'carry-forward',
  insights: 'insights',
  guide: 'guide',
  manage: 'manage',
};

const TAB_URL_ALIASES: Record<string, AppTabId> = {
  leaderboard: 'leaderboard',
  board: 'leaderboard',
  activity: 'activity',
  feed: 'activity',
  badges: 'badges',
  trophies: 'badges',
  'carry-forward': 'sheet',
  carryforward: 'sheet',
  sheet: 'sheet',
  cf: 'sheet',
  insights: 'insights',
  analytics: 'insights',
  guide: 'guide',
  'how-to-use': 'guide',
  help: 'guide',
  manage: 'manage',
  rules: 'manage',
  team: 'manage',
  'rules-and-team': 'manage',
};

export function getTabSlug(tabId: AppTabId): string {
  return TAB_URL_SLUGS[tabId] ?? '';
}

function normalizeTabSlug(raw: string | null | undefined): AppTabId | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^#\/?/, '')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) return null;
  return TAB_URL_ALIASES[cleaned] ?? null;
}

export function parseTabFromUrl(search: string, hash = ''): AppTabId | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const fromQuery = normalizeTabSlug(params.get('tab'));
  if (fromQuery) return fromQuery;

  const trimmedHash = hash.trim();
  if (!trimmedHash) return null;
  return normalizeTabSlug(trimmedHash);
}

export function buildTabUrl(
  baseHref: string,
  tabId: AppTabId,
  options?: { boardId?: string; defaultBoardId?: string }
): string {
  const url = new URL(baseHref);
  url.hash = '';

  if (options && 'boardId' in options) {
    const cleanBoardId = options.boardId?.trim();
    const defaultBoardId = options.defaultBoardId?.trim();
    if (cleanBoardId && cleanBoardId !== defaultBoardId) {
      url.searchParams.set('board', cleanBoardId);
    } else {
      url.searchParams.delete('board');
    }
  }

  const slug = getTabSlug(tabId);
  if (slug) {
    url.searchParams.set('tab', slug);
  } else {
    url.searchParams.delete('tab');
  }

  return url.toString();
}

export function getRoleLabel(role: DemoRole): string {
  const match = DEMO_ROLE_OPTIONS.find((opt) => opt.role === role);
  return match ? match.label : 'Viewer';
}
