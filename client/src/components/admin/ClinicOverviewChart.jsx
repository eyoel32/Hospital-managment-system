import { useState } from 'react';

const CHART_DATA = {
  Weekly: [
    { label: 'Mon', visits: 42, appointments: 35 },
    { label: 'Tue', visits: 58, appointments: 48 },
    { label: 'Wed', visits: 51, appointments: 44 },
    { label: 'Thu', visits: 64, appointments: 55 },
    { label: 'Fri', visits: 72, appointments: 60 },
    { label: 'Sat', visits: 38, appointments: 30 },
    { label: 'Sun', visits: 24, appointments: 18 },
  ],
  Monthly: [
    { label: 'W1', visits: 210, appointments: 175 },
    { label: 'W2', visits: 245, appointments: 205 },
    { label: 'W3', visits: 230, appointments: 195 },
    { label: 'W4', visits: 280, appointments: 240 },
  ],
  Yearly: [
    { label: 'Q1', visits: 1850, appointments: 1520 },
    { label: 'Q2', visits: 2120, appointments: 1780 },
    { label: 'Q3', visits: 2340, appointments: 1960 },
    { label: 'Q4', visits: 2590, appointments: 2150 },
  ],
};

export function ClinicOverviewChart() {
  const [period, setPeriod] = useState('Weekly');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const data = CHART_DATA[period];
  const maxVal = Math.max(...data.flatMap((d) => [d.visits, d.appointments]), 1);

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#142B55]">Clinic Overview</h2>
          <p className="text-xs text-[#64748B]">Patient visits vs. scheduled appointments</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#F4F7FD] p-1 self-start sm:self-auto">
          {['Weekly', 'Monthly', 'Yearly'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPeriod(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                period === tab
                  ? 'bg-[#1677F2] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#142B55]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-5 text-xs font-medium text-[#64748B]">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1677F2]" />
          Patient Visits
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
          Appointments
        </span>
      </div>

      <div className="mt-6 flex h-56 items-end justify-between gap-2 sm:gap-4">
        {data.map((item, idx) => {
          const visitPct = Math.round((item.visits / maxVal) * 100);
          const apptPct = Math.round((item.appointments / maxVal) * 100);
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative flex flex-1 flex-col items-center gap-2 h-full justify-end"
            >
              {hoveredIdx === idx && (
                <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg bg-[#082B5C] px-2.5 py-1.5 text-[11px] text-white shadow-md">
                  <div className="font-semibold">{item.label}</div>
                  <div>Visits: {item.visits}</div>
                  <div>Appointments: {item.appointments}</div>
                </div>
              )}
              <div className="flex w-full max-w-[44px] items-end justify-center gap-1.5 h-44">
                <div
                  style={{ height: `${Math.max(visitPct, 6)}%` }}
                  className="w-1/2 rounded-t-md bg-[#1677F2] transition-all duration-300 hover:opacity-85"
                />
                <div
                  style={{ height: `${Math.max(apptPct, 6)}%` }}
                  className="w-1/2 rounded-t-md bg-[#8B5CF6] transition-all duration-300 hover:opacity-85"
                />
              </div>
              <span className="text-xs font-medium text-[#64748B]">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
