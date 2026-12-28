import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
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
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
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

  const cardAccentClass = replay.isDeduction
    ? 'border-red-200 bg-gradient-to-br from-red-50/40 via-white to-white'
    : reachedFirst
      ? 'border-amber-300 ea-shadow-podium-gold bg-gradient-to-br from-amber-50/55 via-white to-white'
      : hasNewBadges || climbed
        ? 'border-emerald-200 bg-gradient-to-br from-emerald-50/45 via-white to-white'
        : 'border-[var(--color-ea-border)] bg-white';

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
    ? 'text-[var(--color-ea-crimson)]'
    : reachedFirst
      ? 'text-[var(--color-ea-gold)]'
      : climbed
        ? 'text-[var(--color-ea-emerald)]'
        : 'text-[var(--color-ea-navy)]';

  const showBadges = hasNewBadges && (phase === 'sliding' || phase === 'settled');

  return (
    <motion.section
      role="status"
      aria-live="polite"
      aria-label="Score update replay summary"
      initial={{ opacity: 0, y: -8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.985, transition: { duration: EA_DURATION.micro, ease: EA_EASE } }}
      transition={{ duration: EA_DURATION.standard, ease: EA_EASE }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`ea-card relative overflow-hidden rounded-2xl p-4 sm:p-5 space-y-3.5 ${cardAccentClass}`}
    >
      {reachedFirst && (
        <div aria-hidden="true" className="rk-sheen-overlay">
          <div className="rk-sheen-beam" />
        </div>
      )}

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-xs ring-2 ${
              reachedFirst
                ? 'ring-amber-400/70'
                : climbed
                  ? 'ring-emerald-400/50'
                  : 'ring-white'
            }`}
            style={{ backgroundColor: replay.avatarColor }}
          >
            {getInitials(replay.memberName)}
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug font-display">
              <span className={`inline-flex items-center gap-1 ${rankAccentClass}`}>
                <RankIcon className={`w-4 h-4 shrink-0 ${reachedFirst ? 'rk-crown-settle' : ''}`} />
                <span>{statusText}</span>
              </span>
              {replay.rankDelta !== 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] font-mono tabular-nums text-[11px] font-bold text-[var(--color-ea-navy)]">
                  #{replay.before.rank} → #{replay.after.rank}
                </span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono tabular-nums text-[11px] font-bold ${
                  replay.isDeduction
                    ? 'bg-[var(--color-ea-crimson-soft)] border-red-200 text-[var(--color-ea-crimson)]'
                    : 'bg-[var(--color-ea-emerald-soft)] border-emerald-200 text-[var(--color-ea-emerald)]'
                }`}
              >
                {formatSignedPts(replay.deltaPoints)} pts
              </span>
              <span className="font-mono tabular-nums text-slate-700 text-[11px]">
                {formatPtsPlain(replay.before.totalPoints)} →{' '}
                <strong className="text-slate-900">{formatPtsPlain(replay.after.totalPoints)} pts</strong>
              </span>
              {replay.crossedMilestone !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--color-ea-gold-soft)] border border-[var(--color-ea-gold)]/25 text-[11px] font-semibold text-amber-800">
                  Passed {replay.crossedMilestone.toLocaleString()} pts milestone
                </span>
              )}
            </div>

            {replay.loggedSummary && (
              <p className="text-[11px] text-slate-500 pt-0.5 leading-snug">
                {replay.loggedSummary}
              </p>
            )}
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          aria-label="Dismiss update summary"
          onClick={onDismiss}
          className="p-1.5 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </motion.button>
      </div>

      <div
        className="rk-panel-collapse"
        data-open={showBadges ? 'true' : 'false'}
        aria-hidden={!showBadges}
      >
        <div className="rk-panel-collapse-inner">
          <div className="pt-3 border-t border-[var(--color-ea-border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--color-ea-navy)] flex items-center gap-1.5 font-display">
                <span className="w-5 h-5 rounded-md bg-[var(--color-ea-gold-soft)] border border-[var(--color-ea-gold)]/25 flex items-center justify-center shrink-0">
                  <Award className="w-3 h-3 text-[var(--color-ea-gold)]" />
                </span>
                <span>
                  {replay.newlyEarnedBadges.length === 1
                    ? 'New badge earned'
                    : `${replay.newlyEarnedBadges.length} new badges earned`}
                </span>
              </p>
              {onViewBadges && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={onViewBadges}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-ea-navy)] hover:text-[var(--color-ea-crimson)] whitespace-nowrap transition-colors"
                >
                  <span>View Badges</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {replay.newlyEarnedBadges.map((badge, idx) => (
                <motion.div
                  key={badge.id}
                  initial={false}
                  animate={
                    showBadges
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0, y: 6, scale: 0.98 }
                  }
                  transition={{
                    ...EA_SPRING.pop,
                    delay: showBadges ? idx * 0.05 : 0,
                  }}
                  className="p-2.5 rounded-xl bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] flex items-start gap-3"
                >
                  <BadgeMedallion badgeId={badge.id} size={46} className="shrink-0" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 font-display">
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-[var(--color-ea-border)] text-[10px] font-semibold text-slate-500">
                        {badge.isMilestone ? 'Milestone' : 'Sole Leader'} · {badge.categoryLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-snug">
                      {badge.earnedReason}
                    </p>
                    {badge.previousHolderName && (
                      <p className="text-[11px] font-semibold text-amber-800 leading-snug">
                        Taken from {badge.previousHolderName}
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--color-ea-emerald)] font-medium leading-snug">
                      {badge.triggeredByLabel}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {phase === 'settled' && (
        <div className="relative flex items-center justify-end gap-2 pt-0.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onDismiss}
            className="px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ea-navy)] bg-white border border-[var(--color-ea-border)] rounded-lg hover:bg-[var(--color-ea-surface)] hover:border-[var(--color-ea-border-strong)] transition-colors"
          >
            Got it
          </motion.button>
        </div>
      )}
    </motion.section>
  );
};
