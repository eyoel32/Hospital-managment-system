import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';

export function PatientFlowChart({ selectedDate }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'department-overview', selectedDate],
    queryFn: () => adminApi.getDepartmentOverview(selectedDate),
    staleTime: 30 * 1000,
  });

  const doctor = data?.doctor || {};
  const segments = [
    { key: 'waiting', label: 'Waiting', value: doctor.waiting ?? 0, color: '#F59E0B' },
    {
      key: 'inConsultation',
      label: 'In Consultation',
      value: doctor.inConsultation ?? 0,
      color: '#1677F2',
    },
    {
      key: 'completed',
      label: 'Completed',
      value: doctor.completedToday ?? 0,
      color: '#10B981',
    },
  ];

  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col justify-between rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <div>
        <h2 className="text-base font-bold text-[#142B55]">Patient Flow Today</h2>
        <p className="text-xs text-[#64748B]">Current patient status distribution</p>
      </div>

      {isLoading ? (
        <div className="my-5 h-40 animate-pulse rounded-xl bg-slate-100" />
      ) : isError ? (
        <div className="my-5 flex h-40 items-center justify-center text-xs text-[#EF4444]">
          Failed to load patient flow.
        </div>
      ) : (
        <>
          <div className="my-5 flex items-center justify-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 144 144">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="#F4F7FD"
                  strokeWidth="16"
                />
                {total > 0 &&
                  segments.map((seg) => {
                    const segLen = (seg.value / total) * circumference;
                    const dashArray = `${segLen} ${circumference - segLen}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += segLen;
                    return (
                      <circle
                        key={seg.key}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="butt"
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-[#142B55]">{total}</span>
                <span className="text-[11px] font-medium text-[#64748B]">Total Patients</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              return (
                <div key={seg.key} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[#142B55]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.label}
                  </span>
                  <span className="font-semibold text-[#64748B]">
                    {seg.value} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
