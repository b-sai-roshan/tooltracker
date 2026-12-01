const BADGE_VARIANTS = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OUT_OF_STOCK: 'bg-rose-50 text-rose-700 border-rose-200',
  MAINTENANCE: 'bg-amber-50 text-amber-700 border-amber-200',
  RETIRED: 'bg-slate-100 text-slate-600 border-slate-200',

  SUBMITTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'NOT SUBMITTED': 'bg-amber-50 text-amber-700 border-amber-200',

  EARLY: 'bg-sky-50 text-sky-700 border-sky-200',
  ON_TIME: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OVERDUE: 'bg-rose-100 text-rose-800 border-rose-300 font-semibold',

  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'PARTIALLY PAID': 'bg-amber-50 text-amber-700 border-amber-200',
  UNPAID: 'bg-rose-50 text-rose-700 border-rose-200',

  ACTIVE: 'bg-sky-50 text-sky-700 border-sky-200',
  PARTIAL_RETURN: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLEAR: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase();
  const classes = BADGE_VARIANTS[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || key.replaceAll('_', ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${classes}`}
    >
      {text}
    </span>
  );
}
