import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, FileWarning, TrendingUp } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { formatETB } from '../../utils/currency';

const RANGE_OPTIONS = [
  { id: 'daily', label: 'Daily', periodLabel: 'Selected Day' },
  { id: 'weekly', label: 'Weekly', periodLabel: 'Selected Week' },
  { id: 'monthly', label: 'Monthly', periodLabel: 'Selected Month' },
  { id: 'yearly', label: 'Yearly', periodLabel: 'Selected Year' },
];

const DEPT_META = [
  {
    key: 'registration',
    label: 'Registration',
    dot: 'bg-[#1677F2]',
    bar: 'bg-[#1677F2]',
    text: 'text-[#1677F2]',
    bg: 'bg-blue-50/70',
  },
  {
    key: 'laboratory',
    label: 'Laboratory',
    dot: 'bg-purple-500',
    bar: 'bg-purple-500',
    text: 'text-purple-700',
    bg: 'bg-purple-50/70',
  },
  {
    key: 'pharmacy',
    label: 'Pharmacy',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
    text: 'text-emerald-700',
    bg: 'bg-emerald-50/70',
  },
];

export function FinancialPerformance({ selectedDate }) {
  const [range, setRange] = useState('monthly');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'financial-performance', range, selectedDate],
    queryFn: () => adminApi.getFinancialPerformance(range, selectedDate),
    refetchInterval: 2 * 60 * 1000,
    staleTime: 30 * 1000,
  });

  if (isLoading) {
    return (
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200/70" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-100" />
        </div>
        <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-44 animate-pulse rounded-xl bg-slate-100 lg:col-span-2" />
          <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="flex flex-col items-center justify-center rounded-2xl bg-white p-6 text-center shadow-xs ring-1 ring-slate-200/70">
        <AlertCircle className="h-7 w-7 text-[#EF4444]" />
        <h3 className="mt-2 text-sm font-bold text-[#142B55]">
          Failed to load Financial Performance
        </h3>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Unable to load payment and invoice analytics.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-lg bg-[#1677F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
        >
          Retry
        </button>
      </section>
    );
  }

  const summary = data?.summary || {};
  const byDepartment = data?.byDepartment || {
    registration: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
    laboratory: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
    pharmacy: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
  };
  const outstanding = data?.outstanding || {
    totalBalance: 0,
    unpaidCount: 0,
    byDepartment: {
      registration: { count: 0, balance: 0 },
      laboratory: { count: 0, balance: 0 },
      pharmacy: { count: 0, balance: 0 },
    },
  };
  const trend = data?.trend || [];
  const maxTrendValue = Math.max(1, ...trend.map((t) => t.total || 0));

  const activeRangeMeta = RANGE_OPTIONS.find((r) => r.id === range) || RANGE_OPTIONS[2];
  const periodKey = range === 'daily' ? 'today' : range;
  const periodTotal =
    range === 'daily'
      ? summary.todayRevenue || 0
      : range === 'weekly'
        ? summary.weeklyRevenue || 0
        : range === 'yearly'
          ? summary.yearlyRevenue || 0
          : summary.monthlyRevenue || 0;

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
      {/* Compact Header + Period Selector */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1677F2]">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-[#142B55]">
              Financial Performance
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Collected revenue (successful payments only • {data?.timezone || 'Africa/Addis_Ababa'})
            </p>
          </div>
        </div>

        <div className="inline-flex self-start rounded-lg bg-[#F4F7FD] p-1 sm:self-auto">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                range === opt.id
                  ? 'bg-[#1677F2] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#142B55]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Single Compact Financial Overview Strip */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Prominent Collected Revenue */}
        <div className="flex flex-col justify-between rounded-xl bg-[#142B55] px-4 py-3.5 text-white lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-blue-200">
              Collected Revenue • {activeRangeMeta.periodLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              {summary.totalPaidInvoices ?? 0} paid
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold tracking-tight">{formatETB(periodTotal)}</p>
        </div>

        {/* 3 Compact Department Summaries */}
        <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
          {DEPT_META.map((dept) => {
            const val = byDepartment[dept.key]?.[periodKey] || 0;
            const pct = periodTotal > 0 ? Math.round((val / periodTotal) * 100) : 0;
            return (
              <div
                key={dept.key}
                className={`flex flex-col justify-between rounded-xl px-3 py-2.5 ${dept.bg}`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${dept.dot}`} />
                  <span className="truncate text-[11px] font-semibold text-[#142B55]">
                    {dept.label}
                  </span>
                </div>
                <p className="mt-1 truncate text-sm font-bold text-[#142B55]">
                  {formatETB(val)}
                </p>
                <span className={`text-[10px] font-semibold ${dept.text}`}>{pct}% share</span>
              </div>
            );
          })}
        </div>

        {/* Compact Outstanding Invoices Summary */}
        <div className="flex flex-col justify-between rounded-xl bg-amber-50/80 px-3.5 py-2.5 ring-1 ring-amber-200/70 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900">
              <FileWarning className="h-3.5 w-3.5 text-amber-600" />
              Outstanding
            </span>
            <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              {outstanding.unpaidCount || 0} unpaid
            </span>
          </div>
          <p className="mt-1 text-base font-bold text-amber-900">
            {formatETB(outstanding.totalBalance)}
          </p>
          <p className="truncate text-[10px] text-amber-800/80">
            Reg: {outstanding.byDepartment.registration.count} • Lab:{' '}
            {outstanding.byDepartment.laboratory.count} • Pharm:{' '}
            {outstanding.byDepartment.pharmacy.count}
          </p>
        </div>
      </div>

      {/* Charts Directly Below */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue Trend Chart */}
        <div className="rounded-xl bg-[#F4F7FD]/60 p-4 ring-1 ring-slate-200/60 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#142B55]">
              Revenue Trend ({activeRangeMeta.label})
            </h3>
            <span className="text-[10px] font-medium text-[#64748B]">ETB</span>
          </div>

          {trend.length === 0 ? (
            <div className="flex h-36 items-center justify-center text-xs text-[#64748B]">
              No successful payments recorded for this period.
            </div>
          ) : (
            <div className="flex h-36 items-end gap-1.5 overflow-x-auto pt-4">
              {trend.map((item) => {
                const value = item.total || 0;
                const heightPct = value > 0 ? Math.max(4, Math.round((value / maxTrendValue) * 100)) : 0;
                return (
                  <div
                    key={item.label}
                    className="group flex min-w-[28px] flex-1 flex-col items-center gap-1"
                    title={`${item.label}: ${formatETB(value)}`}
                  >
                    <span className="text-[9px] font-semibold text-[#142B55] opacity-0 transition-opacity group-hover:opacity-100">
                      {(value / 100).toFixed(0)}
                    </span>
                    <div className="flex h-24 w-full items-end justify-center">
                      {heightPct > 0 ? (
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-full max-w-[32px] rounded-t-md bg-[#1677F2] transition-all group-hover:bg-blue-700"
                        />
                      ) : (
                        <div className="h-[2px] w-full max-w-[32px] rounded-full bg-slate-200" />
                      )}
                    </div>
                    <span className="w-full truncate text-center text-[10px] text-[#64748B]">
                      {item.label.length === 10 ? item.label.slice(5) : item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Department Comparison Chart */}
        <div className="flex flex-col justify-between rounded-xl bg-[#F4F7FD]/60 p-4 ring-1 ring-slate-200/60">
          <div>
            <h3 className="text-xs font-bold text-[#142B55]">
              Department Comparison ({activeRangeMeta.periodLabel})
            </h3>
            <div className="mt-3 space-y-3">
              {DEPT_META.map((dept) => {
                const val = byDepartment[dept.key]?.[periodKey] || 0;
                const pct = periodTotal > 0 ? Math.round((val / periodTotal) * 100) : 0;
                return (
                  <div key={dept.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#142B55]">{dept.label}</span>
                      <span className={`font-bold ${dept.text}`}>
                        {formatETB(val)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-200/60">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${dept.bar} transition-all`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px]">
            <span className="font-medium text-[#64748B]">Total</span>
            <span className="font-bold text-[#142B55]">{formatETB(periodTotal)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
