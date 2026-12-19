const DEPARTMENTS = [
  { name: 'General Medicine', count: 42, percentage: 84, color: 'bg-[#1677F2]' },
  { name: 'Pediatrics', count: 28, percentage: 68, color: 'bg-[#10B981]' },
  { name: 'Laboratory', count: 24, percentage: 56, color: 'bg-[#8B5CF6]' },
  { name: 'Pharmacy', count: 31, percentage: 72, color: 'bg-[#F59E0B]' },
];

export function DepartmentPerformance() {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <h2 className="text-base font-bold text-[#142B55]">Top Departments</h2>
      <p className="text-xs text-[#64748B]">Activity distribution across clinic units</p>

      <div className="mt-5 space-y-4">
        {DEPARTMENTS.map((dept) => (
          <div key={dept.name} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#142B55]">{dept.name}</span>
              <span className="text-[#64748B]">{dept.count} visits</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F7FD]">
              <div
                className={`h-full rounded-full ${dept.color}`}
                style={{ width: `${dept.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
