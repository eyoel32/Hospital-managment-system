const FLOW_SEGMENTS = [
  { key: 'waiting', label: 'Waiting', value: 18, color: '#F59E0B' },
  { key: 'inConsultation', label: 'In Consultation', value: 12, color: '#1677F2' },
  { key: 'completed', label: 'Completed', value: 34, color: '#10B981' },
];

export function PatientFlowChart() {
  const total = FLOW_SEGMENTS.reduce((sum, s) => sum + s.value, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col justify-between rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <div>
        <h2 className="text-base font-bold text-[#142B55]">Patient Flow Today</h2>
        <p className="text-xs text-[#64748B]">Current patient status distribution</p>
      </div>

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
            {FLOW_SEGMENTS.map((seg) => {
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
        {FLOW_SEGMENTS.map((seg) => (
          <div key={seg.key} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-medium text-[#142B55]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-semibold text-[#64748B]">
              {seg.value} ({Math.round((seg.value / total) * 100)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
