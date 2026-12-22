import React, { useId } from 'react';
import { BadgeId, EarnedBadge } from '../utils/engagement';

interface BadgeMeta {
  bgClass: string;
  borderClass: string;
}

const BADGE_META: Record<BadgeId, BadgeMeta> = {
  top_closer: {
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  interview_pro: {
    bgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
  },
  offer_leader: {
    bgClass: 'bg-pink-50',
    borderClass: 'border-pink-200',
  },
  linkedin_pro: {
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  naukri_specialist: {
    bgClass: 'bg-slate-50',
    borderClass: 'border-slate-300',
  },
  shine_specialist: {
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
  },
  ref_champion: {
    bgClass: 'bg-violet-50',
    borderClass: 'border-violet-200',
  },
  review_star: {
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  consistency_champ: {
    bgClass: 'bg-amber-50/70',
    borderClass: 'border-amber-200',
  },
  hot_hand: {
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
  },
  speedy_closer: {
    bgClass: 'bg-teal-50',
    borderClass: 'border-teal-200',
  },
  zero_dropoffs: {
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
  all_rounder: {
    bgClass: 'bg-cyan-50',
    borderClass: 'border-cyan-200',
  },
};

/**
 * Bespoke flat-vector enamel medallion SVG for each badge.
 * Crisp both inline on the live leaderboard (18–24px) and at showcase size (56–64px),
 * with monochrome slate muted state when unclaimed.
 */
export const BadgeMedallion: React.FC<{
  badgeId: BadgeId;
  size?: number;
  muted?: boolean;
  className?: string;
}> = ({ badgeId, size = 60, muted = false, className = '' }) => {
  const reactId = useId();
  const uid = `med-${badgeId}-${reactId.replace(/:/g, '')}`;

  const palettes: Record<
    BadgeId,
    { ring: string; rim: string; bgTop: string; bgBot: string; fg: string; accent: string }
  > = {
    top_closer: {
      ring: '#D97706',
      rim: '#FDE68A',
      bgTop: '#FFFBEB',
      bgBot: '#FEF3C7',
      fg: '#B45309',
      accent: '#F59E0B',
    },
    interview_pro: {
      ring: '#4F46E5',
      rim: '#C7D2FE',
      bgTop: '#EEF2FF',
      bgBot: '#E0E7FF',
      fg: '#3730A3',
      accent: '#6366F1',
    },
    offer_leader: {
      ring: '#BE185D',
      rim: '#FBCFE8',
      bgTop: '#FDF2F8',
      bgBot: '#FCE7F3',
      fg: '#9D174D',
      accent: '#EC4899',
    },
    linkedin_pro: {
      ring: '#1D4ED8',
      rim: '#BFDBFE',
      bgTop: '#EFF6FF',
      bgBot: '#DBEAFE',
      fg: '#1E40AF',
      accent: '#3B82F6',
    },
    naukri_specialist: {
      ring: '#0F2942',
      rim: '#CBD5E1',
      bgTop: '#F8FAFC',
      bgBot: '#E2E8F0',
      fg: '#0F2942',
      accent: '#C81E1E',
    },
    shine_specialist: {
      ring: '#EA580C',
      rim: '#FED7AA',
      bgTop: '#FFF7ED',
      bgBot: '#FFEDD5',
      fg: '#C2410C',
      accent: '#F59E0B',
    },
    ref_champion: {
      ring: '#7C3AED',
      rim: '#DDD6FE',
      bgTop: '#F5F3FF',
      bgBot: '#EDE9FE',
      fg: '#5B21B6',
      accent: '#8B5CF6',
    },
    review_star: {
      ring: '#B45309',
      rim: '#FDE68A',
      bgTop: '#FFFDF5',
      bgBot: '#FEF3C7',
      fg: '#D97706',
      accent: '#0F2942',
    },
    consistency_champ: {
      ring: '#0F2942',
      rim: '#FCD34D',
      bgTop: '#FFFBEB',
      bgBot: '#F1F5F9',
      fg: '#D97706',
      accent: '#0F2942',
    },
    hot_hand: {
      ring: '#C81E1E',
      rim: '#FECACA',
      bgTop: '#FEF2F2',
      bgBot: '#FEE2E2',
      fg: '#B91C1C',
      accent: '#F59E0B',
    },
    speedy_closer: {
      ring: '#0D9488',
      rim: '#99F6E4',
      bgTop: '#F0FDFA',
      bgBot: '#CCFBF1',
      fg: '#0F766E',
      accent: '#0F2942',
    },
    zero_dropoffs: {
      ring: '#059669',
      rim: '#A7F3D0',
      bgTop: '#ECFDF5',
      bgBot: '#D1FAE5',
      fg: '#047857',
      accent: '#10B981',
    },
    all_rounder: {
      ring: '#0E7490',
      rim: '#A5F3FC',
      bgTop: '#ECFEFF',
      bgBot: '#CFFAFE',
      fg: '#155E75',
      accent: '#0F2942',
    },
  };

  const p = muted
    ? {
        ring: '#CBD5E1',
        rim: '#E2E8F0',
        bgTop: '#F8FAFC',
        bgBot: '#F1F5F9',
        fg: '#94A3B8',
        accent: '#CBD5E1',
      }
    : palettes[badgeId];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={uid} x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bgTop} />
          <stop offset="100%" stopColor={p.bgBot} />
        </linearGradient>
      </defs>

      {/* Outer precision enamel ring */}
      <circle cx="32" cy="32" r="29" fill={p.ring} />
      <circle cx="32" cy="32" r="26" fill={p.rim} />
      <circle cx="32" cy="32" r="23.5" fill={`url(#${uid})`} stroke={p.ring} strokeWidth="1" />

      {/* Subtle corner tick marks for executive coin feel */}
      <circle cx="32" cy="8.5" r="1.2" fill={p.rim} />
      <circle cx="32" cy="55.5" r="1.2" fill={p.rim} />
      <circle cx="8.5" cy="32" r="1.2" fill={p.rim} />
      <circle cx="55.5" cy="32" r="1.2" fill={p.rim} />

      {/* Distinct emblem glyph per badge */}
      {badgeId === 'top_closer' && (
        <g>
          <path d="M24 20l3 3.5L32 18l5 5.5L40 20l-1.5 6h-13L24 20z" fill={p.accent} />
          <path d="M23 28h18v5.5c0 5-4 9-9 9s-9-4-9-9V28z" fill={p.fg} />
          <path
            d="M23 30h-3.5c0 3.5 1.8 5.5 4.2 6M41 30h3.5c0 3.5-1.8 5.5-4.2 6"
            stroke={p.fg}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect x="29.5" y="42" width="5" height="4.5" fill={p.fg} />
          <rect x="24" y="46.5" width="16" height="3.2" rx="1.5" fill={p.fg} />
        </g>
      )}

      {badgeId === 'interview_pro' && (
        <g>
          {/* Candidate interview speech card + check badge */}
          <rect x="18" y="20" width="28" height="20" rx="4" fill={p.fg} />
          <path d="M25 40l-4 6 8-6h-4z" fill={p.fg} />
          {/* Two-person dialogue silhouette inside card */}
          <circle cx="26.5" cy="28" r="3.4" fill={p.rim} />
          <path d="M21.5 36.2c.6-2.8 2.6-4.4 5-4.4s4.4 1.6 5 4.4" fill={p.rim} />
          {/* Checked interview confirmation lines */}
          <path
            d="M34.5 27.2h7M34.5 32.5h5.2"
            stroke={p.bgTop}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Small emerald-tinted accent dot for appeared confirmation */}
          <circle cx="43.5" cy="21.5" r="5" fill={p.accent} stroke={p.bgTop} strokeWidth="1.5" />
          <path
            d="M41.3 21.6l1.5 1.5 3-3"
            stroke={p.bgTop}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {badgeId === 'offer_leader' && (
        <g>
          {/* Signed offer letter document with folded corner + wax seal check */}
          <path
            d="M21 16h15l8 8v23a2 2 0 0 1-2 2H21a2 2 0 0 1-2-2V18a2 2 0 0 1 2-2z"
            fill={p.fg}
          />
          <path d="M36 16v8h8l-8-8z" fill={p.rim} />
          <path
            d="M24 27h14M24 32.5h10M24 38h7.5"
            stroke={p.bgTop}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle cx="40.5" cy="40.5" r="7" fill={p.accent} stroke={p.bgTop} strokeWidth="1.6" />
          <path
            d="M37.4 40.6l2.1 2.1 4.1-4.1"
            stroke={p.bgTop}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {badgeId === 'linkedin_pro' && (
        <g>
          <circle cx="32" cy="32" r="16.5" stroke={p.accent} strokeWidth="2" strokeDasharray="4 3" />
          <rect x="20" y="26" width="24" height="17" rx="3" fill={p.fg} />
          <path
            d="M27 26v-3a2.5 2.5 0 0 1 2.5-2.5h5A2.5 2.5 0 0 1 37 23v3"
            stroke={p.fg}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M20 33.5h24" stroke={p.rim} strokeWidth="1.8" />
          <rect x="29.5" y="31.5" width="5" height="4.2" rx="1" fill={p.bgTop} />
        </g>
      )}

      {badgeId === 'naukri_specialist' && (
        <g>
          <circle cx="32" cy="32" r="15.5" stroke={p.fg} strokeWidth="2.2" fill="none" />
          <path d="M32 14v4M32 46v4M14 32h4M46 32h4" stroke={p.fg} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M32 19l5 13h-10l5-13z" fill={p.accent} />
          <path d="M32 45l-5-13h10l-5 13z" fill={p.fg} />
          <circle cx="32" cy="32" r="2.8" fill={p.bgTop} stroke={p.fg} strokeWidth="1.5" />
        </g>
      )}

      {badgeId === 'shine_specialist' && (
        <g>
          <path
            d="M32 15v5M32 44v5M15 32h5M44 32h5M20 20l3.5 3.5M40.5 40.5L44 44M44 20l-3.5 3.5M23.5 40.5L20 44"
            stroke={p.accent}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="9.5" fill={p.fg} />
          <circle cx="32" cy="32" r="4.8" fill={p.rim} />
        </g>
      )}

      {badgeId === 'ref_champion' && (
        <g>
          {/* Referral network link: referrer connecting two joined nodes */}
          <path
            d="M21.5 39L32 21.5L42.5 39M21.5 39H42.5"
            stroke={p.accent}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="21" r="6" fill={p.fg} />
          <circle cx="32" cy="21" r="2.6" fill={p.rim} />
          <circle cx="21" cy="39.5" r="5.5" fill={p.fg} />
          <circle cx="21" cy="39.5" r="2.3" fill={p.bgTop} />
          <circle cx="43" cy="39.5" r="5.5" fill={p.accent} />
          <path
            d="M40.7 39.6l1.5 1.5 3-3"
            stroke={p.bgTop}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {badgeId === 'review_star' && (
        <g>
          <circle cx="32" cy="32" r="16.5" stroke={p.fg} strokeWidth="1.4" strokeDasharray="2 3" opacity="0.55" />
          <path
            d="M32 16l4.6 9.8 10.6 1.3-7.8 7.3 2 10.6L32 39.8 22.6 45l2-10.6-7.8-7.3 10.6-1.3L32 16z"
            fill={p.fg}
            stroke={p.accent}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 23.5l2.2 4.6 5 .6-3.7 3.5.9 5-4.4-2.4-4.4 2.4.9-5-3.7-3.5 5-.6L32 23.5z"
            fill={p.rim}
          />
        </g>
      )}

      {badgeId === 'consistency_champ' && (
        <g>
          <circle
            cx="32"
            cy="32"
            r="16.5"
            stroke={p.accent}
            strokeWidth="2.6"
            strokeDasharray="12 5.2"
            strokeLinecap="round"
          />
          <path
            d="M32 18c1.5 4.8 8.5 7.5 8.5 16 0 5.5-3.8 10-8.5 10s-8.5-4.5-8.5-10c0-3.8 2-6.5 3.6-8.4.4 2.4 1.9 3.6 2.9 3.6-.8-3.8 1.2-7.8 2-11.2z"
            fill={p.fg}
          />
          <path
            d="M32.2 31.2c2 2.2 3.3 4.2 3.3 6.8 0 2.5-1.5 4.2-3.5 4.2s-3.5-1.7-3.5-4.2c0-2 1.1-3.4 2.1-4.6.4 1.2 1.1 1.6 1.6 1.6-.2-1.4-.1-2.6 0-3.8z"
            fill={p.rim}
          />
        </g>
      )}

      {badgeId === 'hot_hand' && (
        <g>
          <path
            d="M32 16c3.8 4.4 11 8.5 11 18a11 11 0 1 1-22 0c0-4.8 2.4-8.8 5.2-11.5-.1 2.2 1.1 3.8 2.2 4.3C29.4 22.8 30.8 18.8 32 16z"
            fill={p.fg}
          />
          <path
            d="M34.2 21.5l-7.7 12h6.1L29.8 44l8.2-12.5h-6.1l2.3-10z"
            fill={p.accent}
            stroke={p.bgTop}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      )}

      {badgeId === 'speedy_closer' && (
        <g>
          <rect x="28.5" y="14.5" width="7" height="3" rx="1.2" fill={p.accent} />
          <path d="M41.5 21.5l3-3" stroke={p.accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="32" cy="34" r="13.5" fill={p.fg} />
          <circle cx="32" cy="34" r="10.2" fill={p.bgTop} />
          <path
            d="M33.6 26.2l-5.6 8.3h4.5l-2 7.3 6.2-8.8h-4.6l1.5-6.8z"
            fill={p.fg}
          />
        </g>
      )}

      {badgeId === 'zero_dropoffs' && (
        <g>
          <path
            d="M32 16l13 5.2v10.2c0 8.5-5.6 15.2-13 17.6-7.4-2.4-13-9.1-13-17.6V21.2L32 16z"
            fill={p.fg}
          />
          <path
            d="M32 19.6l9.6 3.9v7.8c0 6.4-4 11.7-9.6 13.7-5.6-2-9.6-7.3-9.6-13.7v-7.8L32 19.6z"
            fill={p.accent}
            opacity="0.28"
          />
          <path
            d="M25.8 32.5l4.4 4.4 8.5-8.9"
            stroke={p.bgTop}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {badgeId === 'all_rounder' && (
        <g>
          {/* Full-cycle 4-stage connected diamond */}
          <circle cx="32" cy="32" r="14.5" stroke={p.fg} strokeWidth="2.2" fill="none" />
          <path
            d="M32 17.5L46.5 32 32 46.5 17.5 32 32 17.5z"
            stroke={p.accent}
            strokeWidth="1.6"
            strokeLinejoin="round"
            fill={p.rim}
            fillOpacity="0.4"
          />
          {/* 4 stage nodes */}
          <circle cx="32" cy="17.5" r="3.2" fill={p.fg} />
          <circle cx="46.5" cy="32" r="3.2" fill={p.fg} />
          <circle cx="32" cy="46.5" r="3.2" fill={p.fg} />
          <circle cx="17.5" cy="32" r="3.2" fill={p.fg} />
          {/* Center check */}
          <path
            d="M27.8 32.5l3 3 5.7-6"
            stroke={p.accent}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
};

export const InlineBadgeIcons: React.FC<{
  badges?: EarnedBadge[];
  size?: 'sm' | 'md';
  highlightBadgeIds?: Set<BadgeId>;
  highlightVariant?: 'amber' | 'emerald';
  highlightKey?: string;
}> = ({ badges, size = 'sm', highlightBadgeIds, highlightVariant = 'amber', highlightKey }) => {
  if (!badges || badges.length === 0) return null;
  const px = size === 'md' ? 24 : 20;

  return (
    <span className="inline-flex items-center gap-1 shrink-0 flex-wrap" aria-label="Earned badges">
      {badges.map((badge) => {
        const isHighlighted = Boolean(highlightBadgeIds?.has(badge.id));
        const animClass = isHighlighted
          ? highlightVariant === 'emerald'
            ? 'rk-badge-handover-emerald'
            : 'rk-badge-handover-amber'
          : '';
        return (
          <span
            key={isHighlighted && highlightKey ? `${badge.id}-${highlightKey}` : badge.id}
            title={`${badge.label} · ${badge.reason}`}
            aria-label={`${badge.label}: ${badge.reason}`}
            className={`inline-flex items-center justify-center shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-115 hover:-translate-y-0.5 hover:-rotate-3 ${animClass}`}
          >
            <BadgeMedallion badgeId={badge.id} size={px} />
          </span>
        );
      })}
    </span>
  );
};

export const DrawerBadgeList: React.FC<{ badges?: EarnedBadge[] }> = ({ badges }) => {
  if (!badges || badges.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700">Earned Badges</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {badges.map((badge) => {
          const meta = BADGE_META[badge.id];
          return (
            <div
              key={badge.id}
              className={`rounded-lg border px-2.5 py-2 flex items-center gap-2.5 ${meta.bgClass} ${meta.borderClass}`}
            >
              <BadgeMedallion badgeId={badge.id} size={34} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 leading-tight">
                  {badge.label}
                </p>
                <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                  {badge.reason}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
