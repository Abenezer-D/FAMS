import React from 'react';

interface StatusBadgeProps {
  status: string;
  type?: 'asset' | 'transfer' | 'deletion' | 'branch';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, type = 'asset' }) => {
  let badgeStyle = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';

  const normalized = status.toLowerCase();

  if (normalized === 'active' || normalized === 'completed' || normalized === 'approved' || normalized === 'excellent') {
    badgeStyle = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
  } else if (normalized === 'pending' || normalized === 'awaiting receipt confirmation' || normalized === 'in transfer' || normalized === 'under maintenance') {
    badgeStyle = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
  } else if (normalized === 'pending deletion' || normalized === 'rejected' || normalized === 'inactive' || normalized === 'disposed' || normalized === 'poor') {
    badgeStyle = 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60';
  } else if (normalized === 'good' || normalized === 'fair') {
    badgeStyle = 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800/60';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeStyle}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
      {status}
    </span>
  );
};
