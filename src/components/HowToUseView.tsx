import React, { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarOff,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  MessageSquare,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Swords,
  Table2,
  Trash2,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { BoardMember, BoardMetric, CarryForwardSettings, ScoreEntry } from '../types';
import { resolveConfig } from '../utils/carryForward';
import {
  BADGE_CATALOG,
  computeNextBadgeHints,
  formatAbsPts,
} from '../utils/engagement';
import { BadgeMedallion } from './BadgeIcons';

interface HowToUseViewProps {
  metrics: BoardMetric[];
  members: BoardMember[];
  entries: ScoreEntry[];
  selectedMonth: string;
  dailyTarget: number;
  cfSettings?: CarryForwardSettings | null;
  currentAccountId: string | null;
  isAdmin: boolean;
  onNavigate: (tab: 'leaderboard' | 'sheet' | 'badges' | 'activity' | 'manage') => void;
  onRequireLogin?: (reason: string) => void;
}

export const HowToUseView: React.FC<HowToUseViewProps> = ({
  metrics,
  members,
  entries,
  selectedMonth,
  dailyTarget,
  cfSettings = null,
  currentAccountId,
  isAdmin,
  onNavigate,
  onRequireLogin,
}) => {
  const cfConfig = useMemo(() => resolveConfig(cfSettings), [cfSettings]);
  const currentMember = useMemo(() => {
    if (!currentAccountId) return null;
    return (
      members.find(
        (m) => m.linkedAccountId === currentAccountId || m.id === `member-${currentAccountId}`
      ) ?? null
    );
  }, [currentAccountId, members]);

  const nextBadges = useMemo(() => {
    if (!currentMember) return [];
    return computeNextBadgeHints(members, entries, selectedMonth, currentMember.id, 3);
  }, [currentMember, entries, members, selectedMonth]);

  const positiveMetrics = useMemo(
    () =>
      metrics
        .map((m) => ({
          id: m.id,
          name: m.name,
          points: Math.round(m.defaultPoints * m.multiplier * 100) / 100,
          description: m.description,
        }))
        .filter((m) => m.points >= 0),
    [metrics]
  );

  const negativeMetrics = useMemo(
    () =>
      metrics
        .map((m) => ({
          id: m.id,
          name: m.name,
          points: Math.round(m.defaultPoints * m.multiplier * 100) / 100,
          description: m.description,
        }))
        .filter((m) => m.points < 0),
    [metrics]
  );

  return (
    <div className="space-y-5">
      {/* Executive Header */}
      <div className="bg-[#0F2942] text-white rounded-xl p-4 sm:px-5 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-300 font-medium">
            RK HR Management · Scoreboard Handbook
          </p>
          <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-white flex items-center gap-2 mt-0.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <span>How to Use</span>
          </h1>
          <p className="text-xs text-slate-300/90 mt-1 max-w-2xl">
            Everything in one place: how to log scores, fix mistakes, understand the real hiring pipeline order, and see which badges you can earn next.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('leaderboard')}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2942] bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Go to Leaderboard</span>
        </button>
      </div>

      {/* Live Personal Next Badges to Earn */}
      {currentMember && nextBadges.length > 0 ? (
        <section
          aria-label="Your next badges to earn"
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                <Award className="w-4 h-4 text-[#C81E1E]" />
                <span>Next Badges You Can Earn · {currentMember.name}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live picks based on where you are closest right now this month.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('badges')}
              className="text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E] whitespace-nowrap"
            >
              View all {BADGE_CATALOG.length} badges →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {nextBadges.map((nb) => (
              <button
                key={nb.badgeId}
                type="button"
                onClick={() => onNavigate('badges')}
                className={`text-left border rounded-xl p-3.5 flex items-center gap-3 hover:border-[#0F2942] transition-colors ${
                  nb.isTiedForLead
                    ? 'border-amber-300 bg-amber-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <BadgeMedallion badgeId={nb.badgeId} size={44} />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{nb.label}</p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-600 leading-snug">
                    {nb.actionText}
                  </p>
                  <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        nb.isTiedForLead ? 'bg-amber-500' : 'bg-[#0F2942]'
                      }`}
                      style={{
                        width: `${Math.round(Math.max(0.06, Math.min(1, nb.progressRatio)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : !currentAccountId && onRequireLogin ? (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <p className="text-slate-600">
            Sign in with your name and email to see your personalized{' '}
            <strong className="text-slate-900">Next Badges You Can Earn</strong> tracker right here.
          </p>
          <button
            type="button"
            onClick={() => onRequireLogin('Enter your name and email to see your next badges.')}
            className="text-xs font-semibold text-[#C81E1E] hover:text-[#A61717] whitespace-nowrap self-start sm:self-auto"
          >
            Sign In →
          </button>
        </div>
      ) : null}

      {/* Realistic Hiring Pipeline Flow (Key Rule!) */}
      <section
        aria-label="Realistic scoring pipeline flow"
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>How Pipeline Scoring Works (Real Sequence)</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            A candidate join always moves through the hiring funnel first. You cannot skip straight to{' '}
            <strong className="text-slate-900">2 LinkedIn, 2 Naukri, or 2 Shine joins</strong> without logging the{' '}
            <strong className="text-slate-900">Interview</strong> and <strong className="text-slate-900">Offer</strong> stages behind them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800">
            1. Interview Appeared <span className="font-mono text-emerald-700 ml-1">+10</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800">
            2. Offer Released <span className="font-mono text-emerald-700 ml-1">+15</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <div className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50/70 font-semibold text-emerald-900">
            3. Joined (Naukri +30 · Shine/Ref +50 · LinkedIn +70)
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 flex items-start gap-2.5 text-xs text-slate-600">
          <Star className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p>
            <strong className="text-slate-900">Google Review (+5 pts)</strong> can be logged{' '}
            <strong className="text-slate-900">after an Interview</strong>—either from the candidate who attended or from the client. Example: an Interview + Google Review earns{' '}
            <span className="font-mono tabular-nums font-semibold text-emerald-700">+15 pts</span>, and a full LinkedIn hire cycle with Interview, Offer, and Join earns{' '}
            <span className="font-mono tabular-nums font-semibold text-emerald-700">+95 pts</span>.
          </p>
        </div>
      </section>

      {/* Two-Column Core Guides: Adding Points & Fixing Mistakes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* How to Add Points */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#0F2942]" />
            <span>How to Add Points</span>
          </h2>
          <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
            <li>
              <strong className="text-slate-900">Sign in once</strong> with your name and email (top-right button). You&apos;ll automatically link to your row on the board.
            </li>
            <li>
              On the <strong className="text-slate-900">Leaderboard</strong> tab, click the red{' '}
              <strong className="text-slate-900">+ Add Score</strong> button on the{' '}
              <strong className="text-slate-900">Quick Score</strong> bar, then tap any stage or source card (or use the{' '}
              <strong className="text-slate-900">+ / −</strong> stepper) to enter quantities.
            </li>
            <li>
              Use shortcut buttons like <strong className="text-slate-900">+1 Interview &amp; Offer</strong> or <strong className="text-slate-900">+1 All Stages</strong> to save taps, and add an optional candidate/client note.
            </li>
            <li>
              Check the red submit button—it previews your <strong className="text-slate-900">live rank change</strong> before you tap Save.
            </li>
            <li>
              Need a custom rule, negative deduction, or specific teammate entry? Click{' '}
              <strong className="text-slate-900">Custom / −</strong> next to Add Score.
            </li>
          </ol>
        </section>

        {/* How to Edit or Delete Points */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
            <Pencil className="w-4 h-4 text-[#C81E1E]" />
            <span>Made a Mistake? How to Edit or Delete</span>
          </h2>
          <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
            <li>
              <strong className="text-slate-900">From the Leaderboard</strong>: Tap your own name card (or row) to open your{' '}
              <strong className="text-slate-900">Breakdown Drawer</strong>. Scroll to your logged entries and tap the{' '}
              <strong className="text-slate-900">Edit (pencil)</strong> icon to fix quantity/points/note, or the{' '}
              <strong className="text-slate-900">Delete (trash)</strong> icon to remove a duplicate.
            </li>
            <li>
              <strong className="text-slate-900">From the Activity tab</strong>: Find your recent update, then click{' '}
              <Pencil className="w-3 h-3 inline text-slate-700 mx-0.5" /> Edit or{' '}
              <Trash2 className="w-3 h-3 inline text-red-600 mx-0.5" /> Delete directly beside the entry.
            </li>
            <li>
              <strong className="text-slate-900">Who can edit what</strong>: Teammates can edit or delete{' '}
              <strong className="text-slate-900">their own logged entries</strong> anytime. Score Admins can edit or delete any teammate&apos;s entry if a correction is needed.
            </li>
            <li>
              <strong className="text-slate-900">Drop-offs &amp; Exits</strong>: Don&apos;t delete an older earned join if a candidate backs out later—log the matching{' '}
              <strong className="text-slate-900">negative deduction</strong> (e.g. Exit, Declined, Not Appeared) so monthly history stays accurate.
            </li>
          </ol>
        </section>
      </div>

      {/* Carry Forward (CV Tracker) Guide */}
      <section
        aria-label="How to use Carry Forward CV Tracker"
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#0F2942] font-display flex items-center gap-2">
              <Table2 className="w-4 h-4 text-[#0F2942] shrink-0" />
              <span>Carry Forward (Daily CV Tracker)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Track daily CVs against each recruiter&apos;s target and see the daily shortfall automatically:{' '}
              <strong className="text-slate-900">Shortfall = max(0, Target − CVs Done)</strong>. It tracks each working day individually without compounding across days.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sheet')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163A5F] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Carry Forward</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Target & Privacy Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] text-slate-500">Full Day Target</p>
            <p className="font-mono tabular-nums text-sm font-bold text-[#0F2942] mt-0.5">
              {cfConfig.fullDayTarget} CVs
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] text-slate-500">Half Day Target</p>
            <p className="font-mono tabular-nums text-sm font-bold text-[#0F2942] mt-0.5">
              {cfConfig.halfDayTarget} CVs
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] text-slate-500">Leave Day Target</p>
            <p className="font-mono tabular-nums text-sm font-bold text-[#0F2942] mt-0.5">
              {cfConfig.leaveTarget} {cfConfig.leaveTarget === 0 ? '(L | L)' : 'CVs'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] text-slate-500">Leave Check-In Popup</p>
            <p
              className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
                cfConfig.leaveCheckInEnabled ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {cfConfig.leaveCheckInEnabled ? 'ON (Default)' : 'OFF'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#0F2942]" />
              <span>For Recruiters (Privacy &amp; Daily Entry)</span>
            </h3>
            <ol className="space-y-2 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                <strong className="text-slate-900">Sign in first</strong>: Carry Forward is hidden when logged out. Once signed in, recruiters see{' '}
                <strong className="text-slate-900">only their own column</strong> (admins see everyone).
              </li>
              <li>
                <strong className="text-slate-900">Automatic column setup</strong>: New signups automatically get their own full-day column starting from their signup date.
              </li>
              <li>
                <strong className="text-slate-900">Log CVs or Leave</strong>: Tap any cell in your column to enter your CV count, mark <strong className="text-slate-900">Leave (L)</strong>, or switch a single day to Half Day or Full Day.
              </li>
              <li>
                <strong className="text-slate-900">Blank past days</strong>: If you return with unlogged working days (and the popup is enabled), the{' '}
                <strong className="text-slate-900">Welcome Back Check-In</strong> popup asks if you were on leave or lets you log your CVs—applying immediately and alerting admins.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>For Admins (Schedules, Holidays &amp; Controls)</span>
            </h3>
            <ol className="space-y-2 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                <strong className="text-slate-900">Live Today Pulse &amp; Alerts</strong>: See real-time CVs submitted today vs the team&apos;s effective target, plus{' '}
                <Bell className="w-3 h-3 inline text-amber-600 mx-0.5" /> alerts when returning recruiters self-report leave.
              </li>
              <li>
                <strong className="text-slate-900">Columns &amp; Schedules</strong>: Set anyone as permanent Full Day or Half Day, add temporary half-day date ranges, set custom targets, or click{' '}
                <strong className="text-slate-900">Add Missing Team</strong> to sync existing teammates.
              </li>
              <li>
                <strong className="text-slate-900">Holidays</strong>: Sundays and 2nd &amp; 4th Saturdays are automatic holidays. Use the{' '}
                <CalendarOff className="w-3 h-3 inline text-amber-700 mx-0.5" /> <strong className="text-slate-900">Holidays</strong> button (or click any date cell) to mark custom holidays like Christmas—rows turn yellow, target drops to <strong className="text-slate-900">0</strong>, and leave prompts skip them.
              </li>
              <li>
                <strong className="text-slate-900">Target Rules &amp; Optional Popup</strong>: Edit Full/Half/Leave targets and toggle the{' '}
                <strong className="text-slate-900">Welcome Back Leave Check-In Popup</strong> ON or OFF anytime. The setting saves in Firebase until changed.
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Every Feature & Tab Reference */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 font-display">
          Every Feature Explained
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#0F2942]" />
              <span>Daily Target Ring &amp; Streak</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Shows today&apos;s progress toward the board&apos;s daily target (currently{' '}
              <span className="font-mono font-semibold text-slate-800">{dailyTarget} pts/day</span>
              ) and your consecutive positive days. <strong className="text-slate-800">Sundays and 2nd &amp; 4th Saturdays are skipped</strong> so your streak stays safe on holidays.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>Rank Rival &amp; Next Badge</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Inside Quick Score, see the exact gap to the <strong className="text-slate-800">nearest teammate ahead</strong> with a realistic pipeline suggestion—plus the closest badge you can earn next.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>Weekly Mini-Sprint (Mon–Sat)</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Resets every Monday so anyone can win a crown even late in the month. Shows both <strong className="text-slate-800">This Week&apos;s live leader</strong> and <strong className="text-slate-800">Last Week&apos;s winner</strong>.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
              <span>Rising Star (vs Last Week)</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Spotlights the teammate with the biggest positive point jump compared to last week—celebrating momentum even if they aren&apos;t #1 overall.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-[#C81E1E]" />
              <span>Friendly 1v1 Weekly Duel</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Pairs teammates with similar last-week scores for a fair Mon–Sat tug-of-war matchup so mid-table teammates always have a close race.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#0F2942]" />
              <span>Copy Recap (WhatsApp / Slack)</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Click <strong className="text-slate-800">Copy Recap</strong> on the Leaderboard bar to copy a neat summary of Top 3, Weekly Leader, Rising Star, Badge Holders, and the live board link—ready to paste anywhere.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              <span>Rankings &amp; Day-Wise Grid</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Switch between overall rankings and the 7-day <strong className="text-slate-800">Day-Wise Grid</strong>. Tap any teammate for their full monthly source breakdown. Use the top-left arrows to check past months.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#0F2942]" />
              <span>Activity Feed</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Chronological feed of every update for the selected month. Filter, search, and edit or delete your own mistaken entries quickly.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Table2 className="w-3.5 h-3.5 text-[#0F2942]" />
              <span>Carry Forward &amp; Insights</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              Log daily CVs and leave privately in <strong className="text-slate-800">Carry Forward</strong>. Admins see team-wide CV pulse, shortfall charts, and leave alerts inside <strong className="text-slate-800">Insights</strong>.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              {isAdmin ? (
                <BarChart3 className="w-3.5 h-3.5 text-[#0F2942]" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F2942]" />
              )}
              <span>{isAdmin ? 'Insights, Rules & Team (Admin)' : 'Rules & Team'}</span>
            </p>
            <p className="text-slate-600 leading-relaxed">
              {isAdmin
                ? 'View team trend charts and Carry Forward analytics in Insights, edit scoring rules & daily targets in Score Rules, manage roster/admin access, and create separate boards for different desks.'
                : 'Check active point values and teammates on the board. Share the board link with new joiners or create a separate board for another desk.'}
            </p>
          </div>
        </div>
      </section>

      {/* Live Current Point Rules */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 font-display">
            Live Point Rules on This Board
          </h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('manage')}
              className="text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E]"
            >
              Edit Rules →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-emerald-700">Positive Actions</p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {positiveMetrics.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No positive rules configured.</p>
              ) : (
                positiveMetrics.map((m) => (
                  <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800 truncate">{m.name}</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                      +{formatAbsPts(m.points)} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-[#C81E1E]">Negative Deductions</p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {negativeMetrics.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No negative rules configured.</p>
              ) : (
                negativeMetrics.map((m) => (
                  <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800 truncate">{m.name}</span>
                    <span className="font-mono tabular-nums font-bold text-[#C81E1E] shrink-0">
                      -{formatAbsPts(m.points)} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* All 11 Badges Quick Reference */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>All {BADGE_CATALOG.length} Badges &amp; How to Earn Them</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Competitive badges go to the <strong className="text-slate-700">sole leader only</strong> (ties stay open until broken). Milestone badges are earned by everyone who qualifies.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('badges')}
            className="text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E] whitespace-nowrap"
          >
            Open Live Showcase →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BADGE_CATALOG.map((badge) => (
            <div
              key={badge.id}
              className="border border-slate-200 rounded-lg p-3 flex items-start gap-3"
            >
              <BadgeMedallion badgeId={badge.id} size={40} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 leading-tight">{badge.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {badge.isMilestone ? 'Milestone' : 'Sole Leader'} · {badge.minLabel}
                </p>
                <p className="text-[11px] text-slate-600 leading-snug mt-1">
                  {badge.howToEarn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
