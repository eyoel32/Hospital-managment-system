import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';
import { formatETB } from '../../utils/currency';

const PERIODS = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export function ClinicOverviewChart({ selectedDate }) {
  const [period, setPeriod] = useState('weekly');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'financial-performance', period, selectedDate],
    queryFn: () => adminApi.getFinancialPerformance(period, selectedDate),
    staleTime: 30 * 1000,
  });

  const trend = data?.trend || [];
  const maxVal = Math.max(
    1,
    ...trend.flatMap((d) => [d.registration || 0, d.laboratory || 0, d.pharmacy || 0])
  );

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#142B55]">Clinic Revenue Breakdown</h2>
          <p className="text-xs text-[#64748B]">
            Collected revenue by department ({data?.timezone || 'Africa/Addis_Ababa'})
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#F4F7FD] p-1 self-start sm:self-auto">
          {PERIODS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                period === tab.id
                  ? 'bg-[#1677F2] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#142B55]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium text-[#64748B]">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1677F2]" />
          Registration
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
          Laboratory
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
          Pharmacy
        </span>
      </div>

      {isLoading ? (
        <div className="mt-6 h-56 animate-pulse rounded-xl bg-slate-100" />
      ) : isError ? (
        <div className="mt-6 flex h-56 items-center justify-center text-xs text-[#EF4444]">
          Failed to load revenue breakdown.
        </div>
      ) : (
        <div className="mt-6 flex h-56 items-end justify-between gap-1.5 overflow-x-auto sm:gap-2">
          {trend.map((item, idx) => {
            const regVal = item.registration || 0;
            const labVal = item.laboratory || 0;
            const pharmVal = item.pharmacy || 0;
            const regPct = regVal > 0 ? Math.max(4, Math.round((regVal / maxVal) * 100)) : 0;
            const labPct = labVal > 0 ? Math.max(4, Math.round((labVal / maxVal) * 100)) : 0;
            const pharmPct = pharmVal > 0 ? Math.max(4, Math.round((pharmVal / maxVal) * 100)) : 0;
            const shortLabel = item.label.length === 10 ? item.label.slice(5) : item.label;

            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="relative flex h-full min-w-[24px] flex-1 flex-col items-center justify-end gap-2"
              >
                {hoveredIdx === idx && (
                  <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg bg-[#082B5C] px-2.5 py-1.5 text-[11px] text-white shadow-md">
                    <div className="font-semibold">{item.label}</div>
                    <div>Reg: {formatETB(regVal)}</div>
                    <div>Lab: {formatETB(labVal)}</div>
                    <div>Pharm: {formatETB(pharmVal)}</div>
                  </div>
                )}
                <div className="flex h-44 w-full max-w-[44px] items-end justify-center gap-0.5">
                  <div
                    style={{ height: `${regPct}%` }}
                    className={`w-1/3 rounded-t-sm bg-[#1677F2] transition-all duration-300 ${regPct === 0 ? 'h-[2px] opacity-20' : 'hover:opacity-85'}`}
                  />
                  <div
                    style={{ height: `${labPct}%` }}
                    className={`w-1/3 rounded-t-sm bg-[#8B5CF6] transition-all duration-300 ${labPct === 0 ? 'h-[2px] opacity-20' : 'hover:opacity-85'}`}
                  />
                  <div
                    style={{ height: `${pharmPct}%` }}
                    className={`w-1/3 rounded-t-sm bg-[#10B981] transition-all duration-300 ${pharmPct === 0 ? 'h-[2px] opacity-20' : 'hover:opacity-85'}`}
                  />
                </div>
                <span className="text-[10px] font-medium text-[#64748B]">{shortLabel}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
