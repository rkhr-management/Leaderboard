import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  Crown,
  Minus,
  X,
} from 'lucide-react';
import {
  formatAbsPts,
  formatSignedPts,
  ScoreReplayPayload,
} from '../utils/engagement';
import { BadgeMedallion } from './BadgeIcons';

interface ScoreReplayCardProps {
  replay: ScoreReplayPayload;
  phase: 'holding' | 'counting' | 'sliding' | 'settled';
  onDismiss: () => void;
  onViewBadges?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatPtsPlain(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toLocaleString() : rounded.toFixed(1);
}

export const ScoreReplayCard: React.FC<ScoreReplayCardProps> = ({
  replay,
  phase,
  onDismiss,
  onViewBadges,
}) => {
  const [isPaused, setIsPaused] = useState(false);

  const hasNewBadges = replay.newlyEarnedBadges.length > 0;
  const climbed = replay.rankDelta > 0;
  const dropped = replay.rankDelta < 0;
  const reachedFirst = replay.after.rank === 1 && climbed;

  // Auto-dismiss after the sequence settles, pausing while user hovers/focuses to read badge details
  useEffect(() => {
    if (phase !== 'settled' || isPaused) return;
    const durationMs = hasNewBadges ? 11000 : 7200;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [hasNewBadges, isPaused, onDismiss, phase, replay.id]);

  const cardBorderClass = replay.isDeduction
    ? 'border-red-200 bg-white'
    : reachedFirst
      ? 'border-amber-300 bg-amber-50/25'
      : hasNewBadges || climbed
        ? 'border-emerald-200 bg-emerald-50/20'
        : 'border-slate-200 bg-white';

  const statusText = (() => {
    if (phase === 'holding') return 'Saved — updating standings...';
    if (phase === 'counting') {
      return replay.isDeduction
        ? `Deducting ${formatAbsPts(replay.deltaPoints)} pts...`
        : `Adding +${formatAbsPts(replay.deltaPoints)} pts...`;
    }
    if (climbed) {
      return `${replay.memberName} climbed ${replay.rankDelta} ${
        replay.rankDelta === 1 ? 'place' : 'places'
      }`;
    }
    if (dropped) {
      const n = Math.abs(replay.rankDelta);
      return `${replay.memberName} moved down ${n} ${n === 1 ? 'place' : 'places'}`;
    }
    return `${replay.memberName} stayed at #${replay.after.rank}`;
  })();

  const RankIcon = reachedFirst
    ? Crown
    : climbed
      ? ArrowUpRight
      : dropped
        ? ArrowDownRight
        : Minus;

  const rankAccentClass = replay.isDeduction || dropped
    ? 'text-[#C81E1E]'
    : reachedFirst
      ? 'text-amber-700'
      : climbed
        ? 'text-emerald-700'
        : 'text-[#0F2942]';

  const showBadges = hasNewBadges && (phase === 'sliding' || phase === 'settled');

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Score update replay summary"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`border rounded-xl p-4 sm:p-5 space-y-3.5 shadow-sm rk-collapse-in ${cardBorderClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ backgroundColor: replay.avatarColor }}
          >
            {getInitials(replay.memberName)}
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
              <span className={`inline-flex items-center gap-1 ${rankAccentClass}`}>
                <RankIcon className={`w-4 h-4 shrink-0 ${reachedFirst ? 'rk-crown-settle' : ''}`} />
                <span>{statusText}</span>
              </span>
              {replay.rankDelta !== 0 && (
                <span className="font-mono tabular-nums text-xs font-bold text-slate-700">
                  #{replay.before.rank} → #{replay.after.rank}
                </span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
              <span
                className={`font-mono tabular-nums font-semibold ${
                  replay.isDeduction ? 'text-[#C81E1E]' : 'text-emerald-700'
                }`}
              >
                {formatSignedPts(replay.deltaPoints)} pts
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatPtsPlain(replay.before.totalPoints)} → {formatPtsPlain(replay.after.totalPoints)} pts
              </span>
              {replay.crossedMilestone !== null && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-semibold text-amber-700">
                    Passed {replay.crossedMilestone.toLocaleString()} pts milestone
                  </span>
                </>
              )}
            </div>

            {replay.loggedSummary && (
              <p className="text-[11px] text-slate-500 pt-0.5 leading-snug">
                {replay.loggedSummary}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Dismiss update summary"
          onClick={onDismiss}
          className="p-1.5 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded-lg rk-press shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {showBadges && (
        <div className="pt-3 border-t border-slate-200/80 space-y-2.5 rk-collapse-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                {replay.newlyEarnedBadges.length === 1
                  ? 'New badge earned'
                  : `${replay.newlyEarnedBadges.length} new badges earned`}
              </span>
            </p>
            {onViewBadges && (
              <button
                type="button"
                onClick={onViewBadges}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E] rk-press whitespace-nowrap"
              >
                <span>View Badges</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200/70">
            {replay.newlyEarnedBadges.map((badge) => (
              <div
                key={badge.id}
                className="py-2.5 first:pt-1 last:pb-0 flex items-start gap-3"
              >
                <BadgeMedallion badgeId={badge.id} size={46} className="shrink-0 rk-pop-tick" />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-bold text-slate-900 font-display">
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {badge.isMilestone ? 'Milestone' : 'Sole Leader'} · {badge.categoryLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-snug">
                    {badge.earnedReason}
                  </p>
                  {badge.previousHolderName && (
                    <p className="text-[11px] font-medium text-amber-800 leading-snug">
                      Taken from {badge.previousHolderName}
                    </p>
                  )}
                  <p className="text-[11px] text-emerald-700 font-medium leading-snug">
                    {badge.triggeredByLabel}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'settled' && (
        <div className="flex items-center justify-end gap-2 pt-0.5">
          <button
            type="button"
            onClick={onDismiss}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 rk-press"
          >
            Got it
          </button>
        </div>
      )}
    </section>
  );
};
