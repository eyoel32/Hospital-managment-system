const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  pending_payment: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  awaiting_payment: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  unpaid: 'bg-red-50 text-red-700 ring-red-600/20',
  partially_paid: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  confirmed: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  waiting: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  in_consultation: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  in_progress: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  released: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  dispensed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  sent_to_pharmacy: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  under_review: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  ready_for_payment: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  available: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  partially_available: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  unavailable: 'bg-red-50 text-red-700 ring-red-600/20',
  not_available: 'bg-red-50 text-red-700 ring-red-600/20',
  cancelled: 'bg-red-50 text-red-700 ring-red-600/20',
  rejected: 'bg-red-50 text-red-700 ring-red-600/20',
  pending_review: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  reviewed: 'bg-blue-50 text-[#1677F2] ring-blue-600/20',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  const text = label || String(status).replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${style}`}
    >
      {text}
    </span>
  );
}
