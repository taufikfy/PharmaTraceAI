import React from 'react';

type AccentTone = 'teal' | 'blue' | 'emerald' | 'rose' | 'amber' | 'slate';

const TONE_MAP: Record<AccentTone, { iconBg: string; iconText: string; ring: string }> = {
  teal: {
    iconBg: 'bg-teal-50',
    iconText: 'text-teal-600',
    ring: 'ring-teal-500/15',
  },
  blue: {
    iconBg: 'bg-blue-50',
    iconText: 'text-blue-600',
    ring: 'ring-blue-500/15',
  },
  emerald: {
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    ring: 'ring-emerald-500/15',
  },
  rose: {
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-600',
    ring: 'ring-rose-500/15',
  },
  amber: {
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-600',
    ring: 'ring-amber-500/15',
  },
  slate: {
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-600',
    ring: 'ring-slate-500/15',
  },
};

type MetricCardProps = {
  title: string;
  value: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: AccentTone;
};

export default function MetricCard({
  title,
  value,
  subtitle,
  icon,
  tone = 'teal',
}: MetricCardProps) {
  const styles = TONE_MAP[tone];

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 shadow-soft hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </div>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums tracking-tight truncate">
            {value}
          </div>
          {subtitle && (
            <div className="mt-1.5 text-xs text-slate-500 truncate">{subtitle}</div>
          )}
        </div>

        {icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ring-1 ${styles.iconBg} ${styles.iconText} ${styles.ring}`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
