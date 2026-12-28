import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  DEMO_ROLE_OPTIONS,
  getMobileNavItems,
  getNavGroups,
  getRoleLabel,
  getTabMeta,
  type AppTabId,
  type DemoRole,
  type NavBadgeKey,
  type NavIconKey,
} from '../utils/navConfig';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';

export interface AppShellUser {
  name: string;
  subtitle?: string;
  initials: string;
  isAdmin?: boolean;
}

export interface AppShellProps {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  isAdmin: boolean;
  badges?: Partial<Record<NavBadgeKey, number>>;
  user?: AppShellUser | null;
  onOpenProfile?: () => void;
  onQuickLogScore?: () => void;
  canLogScore?: boolean;
  isDemoMode?: boolean;
  demoRole?: DemoRole;
  onSwitchDemoRole?: (role: DemoRole) => void;
  onRegenerateDemoData?: () => void;
  brandTitle?: string;
  brandSubtitle?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  trophy: Trophy,
  activity: Activity,
  award: Award,
  table: Table2,
  'bar-chart': BarChart3,
  'book-open': BookOpen,
  sliders: SlidersHorizontal,
};

const SIDEBAR_STORAGE_KEY = 'pointledger_sidebar_collapsed';

function readInitialCollapsed(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  isAdmin,
  badges,
  user,
  onOpenProfile,
  onQuickLogScore,
  canLogScore = true,
  isDemoMode = false,
  demoRole = 'admin',
  onSwitchDemoRole,
  onRegenerateDemoData,
  brandTitle = 'PointLedger',
  brandSubtitle = 'RK HR Management',
  headerExtra,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialCollapsed);
  const [moreOpen, setMoreOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const roleMenuRef = useRef<HTMLDivElement>(null);
  const regenTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (regenTimerRef.current !== null) {
        window.clearTimeout(regenTimerRef.current);
      }
    };
  }, []);

  const navGroups = useMemo(() => getNavGroups(isAdmin), [isAdmin]);
  const mobileNav = useMemo(() => getMobileNavItems(isAdmin), [isAdmin]);
  const currentMeta = useMemo(() => getTabMeta(activeTab), [activeTab]);
  const CurrentIcon = ICON_MAP[currentMeta.icon];

  const isMoreActive = useMemo(
    () => mobileNav.more.some((item) => item.id === activeTab),
    [mobileNav.more, activeTab]
  );

  const totalMoreBadge = useMemo(() => {
    return mobileNav.more.reduce((sum, item) => {
      if (!item.badgeKey) return sum;
      return sum + (badges?.[item.badgeKey] ?? 0);
    }, 0);
  }, [mobileNav.more, badges]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!roleMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(event.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRoleMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roleMenuOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [moreOpen]);

  const handleSelect = (tab: AppTabId) => {
    onSelectTab(tab);
    setMoreOpen(false);
  };

  const handleRegenerate = () => {
    if (!onRegenerateDemoData) return;
    setIsRegenerating(true);
    onRegenerateDemoData();
    if (regenTimerRef.current !== null) {
      window.clearTimeout(regenTimerRef.current);
    }
    regenTimerRef.current = window.setTimeout(() => {
      regenTimerRef.current = null;
      setIsRegenerating(false);
    }, 550);
  };

  const getBadgeCount = (key?: NavBadgeKey): number => {
    if (!key || !badges) return 0;
    return badges[key] ?? 0;
  };

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 76 : 256 }}
        transition={{ duration: 0.18, ease: EA_EASE }}
        aria-label="Primary sidebar"
        className="hidden md:flex flex-col shrink-0 sticky top-0 h-screen bg-white border-r border-slate-200 z-30 select-none overflow-hidden"
      >
        {/* Brand Header */}
        <div
          className={`h-16 px-4 border-b border-slate-200/80 flex items-center ${
            sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('leaderboard')}
            className="flex items-center gap-2.5 min-w-0 text-left group rk-press"
            title={brandTitle}
          >
            <span className="relative w-9 h-9 rounded-xl bg-[#0f2942] text-white flex items-center justify-center shrink-0 shadow-sm border-b-2 border-[#c81e1e] group-hover:bg-[#163a5f] transition-colors">
              <Trophy className="w-4 h-4 text-amber-400" />
            </span>
            {!sidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: EA_DURATION.tab, ease: EA_EASE }}
                className="min-w-0"
              >
                <div className="font-display text-[15px] font-bold tracking-tight text-[#0f2942] truncate leading-tight">
                  {brandTitle}
                </div>
                <div className="text-[11px] font-medium text-slate-500 truncate leading-tight mt-0.5">
                  {brandSubtitle}
                </div>
              </motion.div>
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0f2942] hover:bg-slate-100 transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto ea-scroll px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {!sidebarCollapsed ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                  className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400"
                >
                  {group.label}
                </motion.div>
              ) : (
                <div className="mx-auto w-6 h-px bg-slate-200 mb-2" />
              )}

              {group.items.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const active = activeTab === item.id;
                const badgeCount = getBadgeCount(item.badgeKey);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={active ? 'page' : undefined}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`relative w-full flex items-center ${
                      sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                    } rounded-xl text-sm font-semibold transition-colors rk-press ${
                      active
                        ? 'text-white'
                        : 'text-slate-600 hover:text-[#0f2942] hover:bg-slate-100/80'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={EA_SPRING.snap}
                        className="absolute inset-0 rounded-xl bg-[#0f2942] shadow-sm"
                      />
                    )}

                    <Icon
                      className={`relative z-10 w-[18px] h-[18px] shrink-0 ${
                        active ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    />

                    {!sidebarCollapsed && (
                      <motion.span
                        initial={{ opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: EA_DURATION.tab, ease: EA_EASE }}
                        className="relative z-10 truncate flex-1 text-left"
                      >
                        {item.label}
                      </motion.span>
                    )}

                    {badgeCount > 0 && (
                      <span
                        className={`relative z-10 inline-flex items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                          sidebarCollapsed
                            ? 'absolute top-1.5 right-1.5 min-w-4 h-4 px-1 bg-[#c81e1e] text-white ring-2 ring-white'
                            : active
                              ? 'min-w-5 h-5 px-1.5 bg-[#c81e1e] text-white'
                              : 'min-w-5 h-5 px-1.5 bg-red-50 text-[#c81e1e] border border-red-200/80'
                        }`}
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-200/80 space-y-2">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex items-center justify-center p-2 rounded-xl text-slate-500 hover:text-[#0f2942] hover:bg-slate-100 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'
              } rounded-xl hover:bg-slate-100 transition-colors text-left rk-press`}
              title={user ? user.name : 'Sign in'}
            >
              <span className="w-8 h-8 rounded-lg bg-[#0f2942] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user ? user.initials : <User className="w-4 h-4" />}
              </span>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: EA_DURATION.tab, ease: EA_EASE }}
                  className="min-w-0 flex-1"
                >
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {user ? user.name : 'Sign In'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                    {user?.isAdmin && <Shield className="w-3 h-3 text-amber-600 shrink-0" />}
                    <span className="truncate">
                      {user ? user.subtitle ?? (user.isAdmin ? 'Admin' : 'Member') : 'Connect account'}
                    </span>
                  </div>
                </motion.div>
              )}
            </button>
          )}
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Top Action Bar */}
        <header className="sticky top-0 z-20 h-16 ea-glass-bar border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Current Route Title / Mobile Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => handleSelect('leaderboard')}
              className="md:hidden w-8 h-8 rounded-lg bg-[#0f2942] text-white flex items-center justify-center shrink-0 border-b-2 border-[#c81e1e]"
              aria-label={brandTitle}
            >
              <Trophy className="w-4 h-4 text-amber-400" />
            </button>

            <span className="hidden md:flex w-9 h-9 rounded-xl bg-[#eef3f8] text-[#0f2942] items-center justify-center shrink-0 border border-slate-200/80">
              <CurrentIcon className="w-4 h-4" />
            </span>

            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold text-[#0f2942] tracking-tight truncate leading-tight">
                {currentMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate leading-tight mt-0.5">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Right: Demo Controls, Quick Log CTA & Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {headerExtra}

            {isDemoMode && (
              <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-xl bg-amber-50 border border-amber-200/90">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 px-1">
                  <Sparkles className="w-3 h-3 text-amber-600" />
                  <span>Demo</span>
                </span>

                {onSwitchDemoRole && (
                  <div className="relative" ref={roleMenuRef}>
                    <button
                      type="button"
                      onClick={() => setRoleMenuOpen((open) => !open)}
                      aria-haspopup="menu"
                      aria-expanded={roleMenuOpen}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-semibold text-[#0f2942] hover:bg-amber-50/70 transition-colors rk-press"
                    >
                      <span>{getRoleLabel(demoRole)}</span>
                      <ChevronDown className="w-3 h-3 text-slate-500" />
                    </button>

                    <AnimatePresence>
                      {roleMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                          role="menu"
                          className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-slate-200 ea-shadow-float p-1.5 z-40"
                        >
                          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Switch Demo Role
                          </div>
                          {DEMO_ROLE_OPTIONS.map((option) => {
                            const selected = option.role === demoRole;
                            return (
                              <button
                                key={option.role}
                                type="button"
                                role="menuitemradio"
                                aria-checked={selected}
                                onClick={() => {
                                  onSwitchDemoRole(option.role);
                                  setRoleMenuOpen(false);
                                }}
                                className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                                  selected
                                    ? 'bg-[#eef3f8] text-[#0f2942]'
                                    : 'hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <span
                                  className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                    selected ? 'bg-[#0f2942] text-white' : 'border border-slate-300'
                                  }`}
                                >
                                  {selected && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <span className="min-w-0">
                                  <span className="block text-xs font-bold leading-tight">
                                    {option.label}
                                  </span>
                                  <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                                    {option.description}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {onRegenerateDemoData && (
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    title="Regenerate demo data"
                    aria-label="Regenerate demo data"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors rk-press"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isRegenerating ? 'animate-spin' : ''}`}
                    />
                    <span className="hidden lg:inline">Regenerate Data</span>
                  </button>
                )}
              </div>
            )}

            {onQuickLogScore && canLogScore && (
              <button
                type="button"
                onClick={onQuickLogScore}
                className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-xl bg-[#0f2942] hover:bg-[#163a5f] text-white text-xs sm:text-[13px] font-semibold shadow-sm transition-colors rk-press whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-amber-300" />
                <span>Log Score</span>
              </button>
            )}

            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label={user ? `Open profile for ${user.name}` : 'Sign in'}
                className="inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0f2942] transition-colors rk-press"
              >
                <span className="w-6 h-6 rounded-lg bg-[#0f2942] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {user ? user.initials : <User className="w-3.5 h-3.5" />}
                </span>
                <span className="hidden lg:inline max-w-[110px] truncate">
                  {user ? user.name : 'Sign In'}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 ea-glass-bar border-t pb-safe"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {mobileNav.primary.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = activeTab === item.id && !moreOpen;
            const badgeCount = getBadgeCount(item.badgeKey);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors rk-press ${
                  active ? 'text-[#0f2942]' : 'text-slate-500'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-active-dot"
                    transition={EA_SPRING.snap}
                    className="absolute top-1.5 w-6 h-0.5 rounded-full bg-[#0f2942]"
                  />
                )}
                <span className="relative">
                  <Icon className={`w-5 h-5 ${active ? 'text-[#0f2942]' : 'text-slate-400'}`} />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#c81e1e] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold leading-none truncate max-w-full px-0.5">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-label="More navigation options"
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors rk-press ${
              moreOpen || isMoreActive ? 'text-[#0f2942]' : 'text-slate-500'
            }`}
          >
            {(moreOpen || isMoreActive) && (
              <span className="absolute top-1.5 w-6 h-0.5 rounded-full bg-[#0f2942]" />
            )}
            <span className="relative">
              <MoreHorizontal className="w-5 h-5" />
              {totalMoreBadge > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#c81e1e] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {totalMoreBadge > 9 ? '9+' : totalMoreBadge}
                </span>
              )}
            </span>
            <span className="text-[10px] font-semibold leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
              onClick={() => setMoreOpen(false)}
              className="md:hidden fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%', transition: { duration: EA_DURATION.micro, ease: EA_EASE } }}
              transition={EA_SPRING.drawer}
              role="dialog"
              aria-modal="true"
              aria-label="More navigation"
              className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-3xl border-t border-slate-200 ea-shadow-float pb-safe"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span className="w-10 h-1 rounded-full bg-slate-200" />
              </div>

              <div className="flex items-center justify-between px-5 py-2.5 border-b border-slate-100">
                <div className="font-display text-sm font-bold text-[#0f2942]">
                  More Views
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-2">
                {mobileNav.more.map((item) => {
                  const Icon = ICON_MAP[item.icon];
                  const active = activeTab === item.id;
                  const badgeCount = getBadgeCount(item.badgeKey);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border text-left transition-colors rk-press ${
                        active
                          ? 'bg-[#0f2942] border-[#0f2942] text-white'
                          : 'bg-[#f9fafc] border-slate-200/80 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          active ? 'text-amber-300' : 'text-[#0f2942]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold leading-tight">{item.label}</div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            active ? 'text-slate-200' : 'text-slate-500'
                          }`}
                        >
                          {item.subtitle}
                        </div>
                      </div>
                      {badgeCount > 0 && (
                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#c81e1e] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}

                {isDemoMode && (onSwitchDemoRole || onRegenerateDemoData) && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        Demo Mode
                      </span>
                      {onRegenerateDemoData && (
                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`}
                          />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>

                    {onSwitchDemoRole && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {DEMO_ROLE_OPTIONS.map((option) => {
                          const selected = option.role === demoRole;
                          return (
                            <button
                              key={option.role}
                              type="button"
                              onClick={() => {
                                onSwitchDemoRole(option.role);
                                setMoreOpen(false);
                              }}
                              className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                                selected
                                  ? 'bg-[#0f2942] border-[#0f2942] text-white'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
