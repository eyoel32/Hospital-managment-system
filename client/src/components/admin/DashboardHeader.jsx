import { Calendar } from 'lucide-react';

export function DashboardHeader({ selectedDate, onDateChange }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#142B55]">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Welcome back! Here&apos;s what&apos;s happening in your clinic today.
        </p>
      </div>
      <div className="flex items-center gap-2 self-start rounded-xl bg-white px-3.5 py-2 shadow-xs ring-1 ring-slate-200/80 sm:self-auto">
        <Calendar className="h-4 w-4 text-[#1677F2]" />
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => onDateChange(e.target.value)}
          aria-label="Select dashboard date"
          className="bg-transparent text-sm font-medium text-[#142B55] focus:outline-none"
        />
      </div>
    </div>
  );
}
