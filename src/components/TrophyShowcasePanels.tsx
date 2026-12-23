import React from 'react';
import { Trophy } from 'lucide-react';
import { formatMonthLabel } from '../utils/dateUtils';
import { MonthlyHallOfFameEntry, PodiumWinner } from '../utils/trophies';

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
  { block: string; ring: string; badge: string; height: string }
> = {
  1: {
    block: 'bg-gradient-to-b from-amber-400 to-amber-600 text-white',
    ring: 'ring-amber-400',
    badge: 'bg-amber-500 text-white',
    height: 'h-20 sm:h-22',
  },
  2: {
    block: 'bg-gradient-to-b from-slate-600 to-[#0F2942] text-white',
    ring: 'ring-slate-400',
    badge: 'bg-slate-600 text-white',
    height: 'h-16 sm:h-17',
  },
  3: {
    block: 'bg-gradient-to-b from-[#DC2626] to-[#991B1B] text-white',
    ring: 'ring-red-400',
    badge: 'bg-[#C81E1E] text-white',
    height: 'h-13 sm:h-14',
  },
};

const PodiumColumn: React.FC<{ winner: PodiumWinner }> = ({ winner }) => {
  const style = PEDESTAL_STYLES[winner.place];
  return (
    <div className="flex flex-col items-center justify-end min-w-0 flex-1 max-w-44">
      <div className="flex flex-col items-center gap-1 mb-2 min-w-0 w-full px-1">
        <MiniCrown place={winner.place} />
        <div className="relative">
          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xs font-bold text-white ring-2 ${style.ring} shadow-xs`}
            style={{ backgroundColor: winner.avatarColor }}
          >
            {getInitials(winner.memberName)}
          </div>
          <span
            className={`absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-white ${style.badge}`}
          >
            {winner.place}
          </span>
        </div>
        <p className="text-xs font-bold text-slate-900 truncate max-w-full text-center mt-0.5">
          {winner.memberName}
        </p>
      </div>
      <div
        className={`w-full rounded-t-lg ${style.block} ${style.height} flex flex-col items-center justify-center px-2 shadow-inner`}
      >
        <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
          {winner.place === 1 ? 'Champion' : winner.place === 2 ? 'Runner-up' : '3rd Place'}
        </span>
        <span className="font-mono tabular-nums text-sm font-bold leading-tight">
          {formatPts(winner.totalPoints)} <span className="text-[10px] font-medium opacity-85">pts</span>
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
          <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 h-60 animate-pulse" />
        ))}
      </div>
    );
  }

  if (hallOfFame.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2.5">
        <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6 text-amber-500" />
        </div>
        <h2 className="text-base font-bold text-slate-900 font-display">
          Trophy Shelf Ready for Its First Champions
        </h2>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          When each month wraps up, its final Top 3 podium winners are permanently displayed here so
          the team&apos;s victories never disappear.
        </p>
      </div>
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
          <article
            key={month.monthKey}
            style={{ ['--rk-delay' as string]: `${Math.min(idx * 45, 220)}ms` }}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col rk-stagger-in rk-card-lift"
          >
            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#0F2942] font-display truncate">
                    {formatMonthLabel(month.monthKey)}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatPts(month.totalBoardPoints)} team pts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectMonth(month.monthKey)}
                className="text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E] whitespace-nowrap shrink-0 transition-colors"
              >
                View Badges →
              </button>
            </div>

            <div className="px-4 sm:px-6 pt-5 pb-0 flex items-end justify-center gap-2.5 sm:gap-3.5 bg-gradient-to-b from-white to-slate-50/70 flex-1 min-h-48">
              {ordered.map((winner) => (
                <PodiumColumn key={winner.memberId} winner={winner} />
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
};
