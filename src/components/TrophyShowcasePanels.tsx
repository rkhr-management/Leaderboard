import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Trophy } from 'lucide-react';
import { formatMonthLabel } from '../utils/dateUtils';
import { MonthlyHallOfFameEntry, PodiumWinner } from '../utils/trophies';
import { EA_DURATION, EA_EASE } from '../utils/motion';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatPts(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return rounded.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

const MiniCrown: React.FC<{ place: 1 | 2 | 3 }> = ({ place }) => {
  if (place === 1) {
    return (
      <svg className="w-5 h-3.5 drop-shadow-xs" viewBox="0 0 28 20" fill="none" aria-hidden="true">
        <path
          d="M2.5 16L4.5 5.5L9.5 10.5L14 2.5L18.5 10.5L23.5 5.5L25.5 16H2.5Z"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="2.5" y="16" width="23" height="2.4" rx="1.2" fill="#D97706" />
      </svg>
    );
  }
  if (place === 2) {
    return (
      <svg className="w-4.5 h-3 drop-shadow-xs" viewBox="0 0 28 20" fill="none" aria-hidden="true">
        <path
          d="M2.5 16L4.8 6L10 10.8L14 3.2L18 10.8L23.2 6L25.5 16H2.5Z"
          fill="#CBD5E1"
          stroke="#475569"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="2.5" y="16" width="23" height="2.4" rx="1.2" fill="#64748B" />
      </svg>
    );
  }
  return (
    <svg className="w-4.5 h-3 drop-shadow-xs" viewBox="0 0 28 20" fill="none" aria-hidden="true">
      <path
        d="M3 16L5.5 6.8L10.5 11.2L14 4L17.5 11.2L22.5 6.8L25 16H3Z"
        fill="#EF4444"
        stroke="#991B1B"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="3" y="16" width="22" height="2.4" rx="1.2" fill="#B91C1C" />
    </svg>
  );
};

const PEDESTAL_STYLES: Record<
  1 | 2 | 3,
  { block: string; ring: string; badge: string; height: string; label: string }
> = {
  1: {
    block:
      'bg-gradient-to-b from-amber-400 via-amber-500 to-amber-600 text-white ea-shadow-podium-gold',
    ring: 'ring-amber-400 ring-offset-2 ring-offset-white',
    badge: 'bg-amber-500 text-white',
    height: 'h-22 sm:h-24',
    label: 'Champion',
  },
  2: {
    block: 'bg-gradient-to-b from-slate-500 via-slate-600 to-[#0f2942] text-white',
    ring: 'ring-slate-300 ring-offset-2 ring-offset-white',
    badge: 'bg-slate-600 text-white',
    height: 'h-17 sm:h-18',
    label: 'Runner-up',
  },
  3: {
    block: 'bg-gradient-to-b from-[#dc2626] via-[#c81e1e] to-[#991b1b] text-white',
    ring: 'ring-amber-700/40 ring-offset-2 ring-offset-white',
    badge: 'bg-[#c81e1e] text-white',
    height: 'h-14 sm:h-15',
    label: '3rd Place',
  },
};

const PodiumColumn: React.FC<{ winner: PodiumWinner }> = ({ winner }) => {
  const style = PEDESTAL_STYLES[winner.place];
  const isFirst = winner.place === 1;
  return (
    <div className="flex flex-col items-center justify-end min-w-0 flex-1 max-w-44">
      <div className="flex flex-col items-center gap-1 mb-2.5 min-w-0 w-full px-1">
        <div className={isFirst ? 'rk-crown-settle' : ''}>
          <MiniCrown place={winner.place} />
        </div>
        <div className="relative">
          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xs font-bold text-white ring-2 ${style.ring} shadow-xs`}
            style={{ backgroundColor: winner.avatarColor }}
          >
            {getInitials(winner.memberName)}
          </div>
          <span
            className={`absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-white shadow-xs ${style.badge}`}
          >
            {winner.place}
          </span>
        </div>
        <p
          className={`text-xs font-bold truncate max-w-full text-center mt-1 ${
            isFirst ? 'text-[var(--color-ea-navy)]' : 'text-slate-800'
          }`}
        >
          {winner.memberName}
        </p>
      </div>
      <div
        className={`relative overflow-hidden w-full rounded-t-xl ${style.block} ${style.height} flex flex-col items-center justify-center px-2 border-t border-white/30`}
      >
        {isFirst && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent"
          />
        )}
        <span className="relative text-[10px] font-semibold uppercase tracking-wider opacity-90">
          {style.label}
        </span>
        <span className="relative font-mono tabular-nums text-sm sm:text-base font-bold leading-tight mt-0.5">
          {formatPts(winner.totalPoints)}{' '}
          <span className="text-[10px] font-medium opacity-85">pts</span>
        </span>
      </div>
    </div>
  );
};

interface HallOfFamePanelProps {
  hallOfFame: MonthlyHallOfFameEntry[];
  loading: boolean;
  onSelectMonth: (monthKey: string) => void;
}

export const HallOfFamePanel: React.FC<HallOfFamePanelProps> = ({
  hallOfFame,
  loading,
  onSelectMonth,
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[1, 2].map((idx) => (
          <div
            key={idx}
            className="ea-card rounded-2xl p-5 h-64 flex flex-col justify-between animate-pulse"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-32 bg-slate-200/80 rounded" />
              <div className="h-3.5 w-20 bg-slate-200/70 rounded" />
            </div>
            <div className="flex items-end justify-center gap-3 pt-6">
              <div className="flex-1 max-w-32 h-16 bg-slate-100 rounded-t-xl" />
              <div className="flex-1 max-w-32 h-24 bg-slate-200/70 rounded-t-xl" />
              <div className="flex-1 max-w-32 h-13 bg-slate-100 rounded-t-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (hallOfFame.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: EA_DURATION.standard, ease: EA_EASE }}
        className="ea-card rounded-2xl p-10 sm:p-12 text-center space-y-3"
      >
        <div className="w-13 h-13 rounded-2xl bg-[var(--color-ea-gold-soft)] border border-[var(--color-ea-gold)]/25 flex items-center justify-center mx-auto ea-shadow-podium-gold">
          <Trophy className="w-6 h-6 text-[var(--color-ea-gold)]" />
        </div>
        <h2 className="text-base font-bold text-[var(--color-ea-navy)] font-display">
          Trophy Shelf Ready for Its First Champions
        </h2>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          When each month wraps up, its final Top 3 podium winners are permanently displayed here so
          the team&apos;s victories never disappear.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {hallOfFame.map((month, idx) => {
        const first = month.winners.find((w) => w.place === 1);
        const second = month.winners.find((w) => w.place === 2);
        const third = month.winners.find((w) => w.place === 3);
        const ordered = [second, first, third].filter((w): w is PodiumWinner => Boolean(w));

        return (
          <motion.article
            key={month.monthKey}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: EA_DURATION.standard,
              delay: Math.min(idx * EA_DURATION.staggerStep, 0.2),
              ease: EA_EASE,
            }}
            className="ea-card-interactive rounded-2xl overflow-hidden flex flex-col group"
          >
            <div className="px-4 sm:px-5 py-3.5 bg-[var(--color-ea-surface)] border-b border-[var(--color-ea-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[var(--color-ea-gold-soft)] border border-[var(--color-ea-gold)]/20 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-[var(--color-ea-gold)]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[var(--color-ea-navy)] font-display truncate">
                    {formatMonthLabel(month.monthKey)}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatPts(month.totalBoardPoints)} team pts
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectMonth(month.monthKey)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--color-ea-navy)] bg-white border border-[var(--color-ea-border)] hover:border-[var(--color-ea-navy)]/30 hover:bg-[var(--color-ea-navy-soft)] whitespace-nowrap shrink-0 transition-colors"
              >
                <span>View Badges</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5" />
              </motion.button>
            </div>

            <div className="relative px-4 sm:px-6 pt-6 pb-0 flex items-end justify-center gap-2.5 sm:gap-4 bg-gradient-to-b from-white via-white to-[var(--color-ea-surface)] flex-1 min-h-52">
              {first && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-36 h-24 rounded-full bg-amber-300/15 blur-2xl"
                />
              )}
              {ordered.map((winner) => (
                <PodiumColumn key={winner.memberId} winner={winner} />
              ))}
            </div>
          </motion.article>
        );
      })}
    </div>
  );
};
