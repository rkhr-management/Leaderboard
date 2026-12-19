import React from 'react';
import { BriefcaseBusiness, ShieldCheck, Star, Trophy } from 'lucide-react';
import { BadgeId, EarnedBadge } from '../utils/engagement';

interface BadgeMeta {
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  bgClass: string;
  borderClass: string;
}

const BADGE_META: Record<BadgeId, BadgeMeta> = {
  top_closer: {
    icon: Trophy,
    colorClass: 'text-amber-600',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  linkedin_pro: {
    icon: BriefcaseBusiness,
    colorClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  review_star: {
    icon: Star,
    colorClass: 'text-amber-500',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  zero_dropoffs: {
    icon: ShieldCheck,
    colorClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
};

export const InlineBadgeIcons: React.FC<{
  badges?: EarnedBadge[];
  size?: 'sm' | 'md';
}> = ({ badges, size = 'sm' }) => {
  if (!badges || badges.length === 0) return null;
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span className="inline-flex items-center gap-1 shrink-0" aria-label="Earned badges">
      {badges.map((badge) => {
        const meta = BADGE_META[badge.id];
        const Icon = meta.icon;
        return (
          <span
            key={badge.id}
            title={`${badge.label} · ${badge.reason}`}
            aria-label={`${badge.label}: ${badge.reason}`}
            className="inline-flex items-center justify-center shrink-0"
          >
            <Icon className={`${iconClass} ${meta.colorClass}`} />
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
          const Icon = meta.icon;
          return (
            <div
              key={badge.id}
              className={`rounded-lg border px-2.5 py-2 flex items-start gap-2 ${meta.bgClass} ${meta.borderClass}`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.colorClass}`} />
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
